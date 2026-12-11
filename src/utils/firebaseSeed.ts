import { doc, getDoc, writeBatch } from 'firebase/firestore';
import {
  DEFAULT_CERTIFICATES,
  DEFAULT_CLUBS,
  DEFAULT_CONGRESS,
  DEFAULT_CONGRESS_DELEGATES,
  DEFAULT_CONGRESS_WISHES,
  DEFAULT_CONTESTS,
  DEFAULT_CONTEST_CANDIDATES,
  DEFAULT_CONTEST_CRITERIA,
  DEFAULT_CURRENT_YEAR,
  DEFAULT_DOCUMENTS,
  DEFAULT_EVENTS,
  DEFAULT_FORMS,
  DEFAULT_MEDIA,
  DEFAULT_MEMBERS_SEED,
  DEFAULT_POSTS,
  DEFAULT_SETTINGS,
  DEFAULT_TEAMS_SEED,
  DEFAULT_TESTS,
  buildDefaultPortalPayload,
} from './defaultPortalData';
import { BOOTSTRAP_ADMIN_EMAIL, OperationType, db, handleFirestoreError } from './firebase';
import { SYSTEM_ROLE_DEFINITIONS, hashAnswerAsync } from './securityClient';

const SEEDED_DOC_PATH = 'system_meta/seeded';

function cleanId(val: unknown): string {
  return String(val ?? '').replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function ensureSeededByAdmin(adminEmail: string): Promise<void> {
  const emailLower = adminEmail.trim().toLowerCase();
  if (emailLower !== BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
    return;
  }

  let alreadySeeded = false;
  try {
    const snap = await getDoc(doc(db, 'system_meta', 'seeded'));
    alreadySeeded = snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, SEEDED_DOC_PATH);
  }
  if (alreadySeeded) return;

  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  // 1. System settings
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    batch.set(doc(db, 'system_settings', key), {
      key,
      value: String(value),
      updatedAt: nowIso,
    });
  }

  // 2. Roles
  for (const r of SYSTEM_ROLE_DEFINITIONS) {
    batch.set(doc(db, 'roles', r.code), {
      code: r.code,
      name: r.name,
      description: r.description,
      isSystem: true,
      permissions: r.permissions,
    });
  }

  // 3. Bootstrap Admin User + users_by_email mapping
  const adminUserDoc = {
    id: 1,
    username: 'admin',
    email: BOOTSTRAP_ADMIN_EMAIL.toLowerCase(),
    fullName: 'Tổng phụ trách Đội (Admin)',
    title: 'Quản trị hệ thống Liên đội THCS Hậu Giang',
    primaryRoleCode: 'admin',
    extraRoles: [] as string[],
    customPermissions: {},
    assignedTeamId: null as number | null,
    assignedContestIds: [] as number[],
    isLocked: false,
    lastLoginAt: nowIso,
    createdAt: nowIso,
  };
  batch.set(doc(db, 'users', '1'), adminUserDoc);
  batch.set(doc(db, 'users_by_email', BOOTSTRAP_ADMIN_EMAIL.toLowerCase()), adminUserDoc);

  // 4. School year & initial 16 weeks (Weeks 1-2 locked, Week 3 active)
  batch.set(doc(db, 'school_years', '1'), {
    id: DEFAULT_CURRENT_YEAR.id,
    name: DEFAULT_CURRENT_YEAR.name,
    theme: DEFAULT_CURRENT_YEAR.theme,
    startDate: DEFAULT_CURRENT_YEAR.start_date,
    endDate: DEFAULT_CURRENT_YEAR.end_date,
    isCurrent: true,
    isArchived: false,
  });

  const baseDate = new Date('2026-09-07T00:00:00Z');
  for (let w = 1; w <= 16; w++) {
    const startD = new Date(baseDate.getTime() + (w - 1) * 7 * 86400000);
    const endD = new Date(startD.getTime() + 5 * 86400000);
    batch.set(doc(db, 'school_weeks', String(w)), {
      id: w,
      schoolYearId: 1,
      semester: 1,
      weekNumber: w,
      name: `Tuần ${w}`,
      startDate: startD.toISOString().slice(0, 10),
      endDate: endD.toISOString().slice(0, 10),
      isHoliday: false,
      isLocked: w <= 2,
      lockedAt: w <= 2 ? nowIso : null,
    });
  }

  // 5. Teams
  for (const t of DEFAULT_TEAMS_SEED) {
    batch.set(doc(db, 'teams', String(t.id)), {
      id: t.id,
      schoolYearId: t.school_year_id,
      name: t.name,
      grade: t.grade,
      emulationGroup: t.emulation_group,
      classType: t.class_type,
      gvcnName: t.gvcn_name,
      leaderName: t.leader_name,
      targetSize: t.target_size,
      isArchived: false,
    });
  }

  // 6. Members
  for (const m of DEFAULT_MEMBERS_SEED) {
    batch.set(doc(db, 'members', String(m.id)), {
      id: m.id,
      schoolYearId: m.school_year_id,
      teamId: m.team_id,
      teamName: m.team_name,
      grade: m.grade,
      studentCode: m.student_code,
      fullName: m.full_name,
      dob: m.dob,
      gender: m.gender,
      position: m.position,
      joinDate: m.join_date,
      status: m.status,
      qrToken: m.qr_token,
    });
  }

  // 7. Violation Types & Initial Violations
  const violationTypes = [
    { id: 1, code: 'VP01', name: 'Đi học trễ sau trống vào lớp', category: 'Chuyên cần', deductionPoints: 0.5, targetScope: 'Cá nhân' },
    { id: 2, code: 'VP02', name: 'Không đeo khăn quàng đỏ / sai đồng phục', category: 'Nề nếp', deductionPoints: 0.5, targetScope: 'Cá nhân' },
    { id: 3, code: 'VP03', name: 'Lớp mất trật tự giờ tự quản / truy bài', category: 'Tập thể', deductionPoints: 1.0, targetScope: 'Tập thể' },
    { id: 4, code: 'VP04', name: 'Vệ sinh lớp chưa sạch cuối buổi', category: 'Vệ sinh', deductionPoints: 1.0, targetScope: 'Tập thể' },
    { id: 5, code: 'VP05', name: 'Không tham gia chào cờ đầu tuần không phép', category: 'Nghi thức', deductionPoints: 1.5, targetScope: 'Cả hai' },
  ];
  for (const vt of violationTypes) {
    batch.set(doc(db, 'violation_types', String(vt.id)), {
      ...vt,
      isActive: true,
    });
  }

  batch.set(doc(db, 'violations', '1'), {
    id: 1,
    schoolYearId: 1,
    weekId: 3,
    teamId: 2,
    memberId: null,
    violationTypeId: 3,
    scope: 'Tập thể',
    occurredDate: '2026-09-22',
    occurrences: 1,
    deductedPoints: 0.5,
    note: 'Nhắc nhở giờ truy bài sáng thứ Ba',
    evidenceUrl: '',
    recordedById: 1,
    recordedByEmail: BOOTSTRAP_ADMIN_EMAIL.toLowerCase(),
    recordedByName: 'Tổng phụ trách Đội',
    isCancelled: false,
    createdAt: nowIso,
  });

  // 8. Good Deeds & Movements
  const gdCategories = [
    { id: 1, name: 'Nhặt được của rơi trả người đánh mất', bonusPoints: 1.5 },
    { id: 2, name: 'Đôi bạn cùng tiến giúp bạn học tập', bonusPoints: 1.0 },
    { id: 3, name: 'Chi đội giữ gìn lớp xanh - sạch - đẹp', bonusPoints: 1.0 },
  ];
  for (const cat of gdCategories) {
    batch.set(doc(db, 'good_deed_categories', String(cat.id)), cat);
  }

  batch.set(doc(db, 'good_deeds', '1'), {
    id: 1,
    schoolYearId: 1,
    weekId: 3,
    teamId: 5,
    memberId: 14,
    categoryId: 1,
    scope: 'Cá nhân',
    title: 'Nhặt được ví tại cầu thang dãy B nộp phòng Giám thị',
    bonusPoints: 1.5,
    recordedDate: '2026-09-22',
    status: 'Đã duyệt',
    recordedById: 1,
    createdAt: nowIso,
  });

  batch.set(doc(db, 'movements', '1'), {
    id: 1,
    schoolYearId: 1,
    title: 'Phong trào Kế hoạch nhỏ đợt 1',
    description: 'Thu gom giấy vụn, vỏ lon gây quỹ Vì bạn nghèo',
    startDate: '2026-09-15',
    endDate: '2026-10-30',
    targetMetric: '3kg giấy/đội viên',
    bonusPoints: 2.0,
    status: 'Đang diễn ra',
  });

  batch.set(doc(db, 'movement_participations', '1'), {
    id: 1,
    movementId: 1,
    teamId: 1,
    weekId: 3,
    resultSummary: 'Chi đội 6A1 hoàn thành 135kg giấy vụn (vượt chỉ tiêu)',
    evidenceUrl: '',
    awardedPoints: 2.0,
    status: 'Đã duyệt',
    createdAt: nowIso,
  });
  batch.set(doc(db, 'movement_participations', '2'), {
    id: 2,
    movementId: 1,
    teamId: 5,
    weekId: 3,
    resultSummary: 'Chi đội 8A1 đạt 122kg giấy vụn',
    evidenceUrl: '',
    awardedPoints: 1.5,
    status: 'Đã duyệt',
    createdAt: nowIso,
  });

  // 9. Emulation Entries (Week 3) & Week 3 Publication
  const baseScores = [9.8, 8.9, 9.4, 8.5, 9.7, 8.8, 9.5, 9.0];
  DEFAULT_TEAMS_SEED.forEach((t, idx) => {
    batch.set(doc(db, 'emulation_entries', `3_${t.id}`), {
      id: idx + 1,
      schoolYearId: 1,
      weekId: 3,
      teamId: t.id,
      soDauBaiScore: baseScores[idx],
      totalPeriods: 28,
      manualBonus: idx % 3 === 0 ? 0.5 : 0,
      manualDeduction: 0,
      note: 'Số liệu chuẩn Tuần 3',
      updatedBy: 1,
      updatedAt: nowIso,
    });
  });

  const defaultPortal = buildDefaultPortalPayload();
  batch.set(doc(db, 'emulation_publications', '1'), {
    id: 1,
    schoolYearId: 1,
    scopeType: 'Tuần',
    scopeRef: 'Tuần 3',
    title: defaultPortal.publications[0].title,
    status: 'Đã công bố',
    scheduledAt: null,
    publishedAt: defaultPortal.publications[0].published_at,
    rankings: defaultPortal.publications[0].rankings,
    publishedBy: 1,
  });

  // 10. Specialist Badges & Sample Training Record
  const badges = [
    { id: 1, name: 'An toàn giao thông', level: 'Hạng Nhì', criteria: 'Nắm vững luật giao thông đường bộ và thực hành đội mũ bảo hiểm chuẩn.' },
    { id: 2, name: 'Nghi thức Đội', level: 'Hạng Nhất', criteria: 'Thực hành chuẩn 7 yêu cầu đội viên và trống kèn nghi thức.' },
    { id: 3, name: 'Nhà sử học nhỏ tuổi', level: 'Hạng Ba', criteria: 'Đạt >= 70% bài kiểm tra Lịch sử Đội TNTP Hồ Chí Minh.' },
  ];
  for (const b of badges) {
    batch.set(doc(db, 'specialist_badges', String(b.id)), b);
  }
  batch.set(doc(db, 'member_training_records', '1'), {
    id: 1,
    memberId: 1,
    badgeId: 2,
    schoolYearId: 1,
    score: 9.5,
    status: 'Hoàn thành',
    completedAt: nowIso,
  });

  // 11. Contests, Criteria, Candidates & Lookup Entries
  for (const c of DEFAULT_CONTESTS) {
    batch.set(doc(db, 'contests', String(c.id)), {
      id: c.id,
      schoolYearId: 1,
      title: c.title,
      category: c.category,
      description: c.description,
      rules: c.rules,
      targetAudience: c.target_audience,
      mode: c.mode,
      startDate: c.start_date,
      endDate: c.end_date,
      regOpenAt: c.reg_open_at,
      regCloseAt: c.reg_close_at,
      location: c.location,
      bannerUrl: c.banner_url,
      rounds: c.rounds || ['Vòng 1'],
      status: c.status,
      resultsPublished: c.results_published === 1,
      lookupOpen: c.lookup_open === 1,
      resultsScheduledAt: null,
      scoringAggregation: c.scoring_aggregation || 'average',
      isPublic: true,
    });
  }

  for (const crit of DEFAULT_CONTEST_CRITERIA) {
    batch.set(doc(db, 'contest_criteria', String(crit.id)), {
      id: crit.id,
      contestId: crit.contest_id,
      name: crit.name,
      maxScore: crit.max_score,
      weight: crit.weight,
      sortOrder: crit.sort_order,
      isPublic: true,
    });
  }

  for (const cand of DEFAULT_CONTEST_CANDIDATES) {
    batch.set(doc(db, 'contest_candidates', String(cand.id)), {
      id: cand.id,
      contestId: cand.contest_id,
      memberId: cand.member_id,
      teamId: cand.team_id,
      sbd: cand.sbd,
      lookupCode: cand.lookup_code,
      fullName: cand.full_name,
      unitName: cand.unit_name,
      groupName: cand.group_name,
      roomName: cand.room_name,
      qrToken: cand.qr_token,
      approvalStatus: cand.approval_status,
      prize: cand.prize,
      finalRank: cand.final_rank,
      finalScore: cand.final_score,
      appealNote: cand.appeal_note,
    });
    const lookupKey = cleanId(`${cand.contest_id}_${cand.sbd.toUpperCase()}_${cand.lookup_code.toUpperCase()}`);
    batch.set(doc(db, 'contest_lookup', lookupKey), {
      contestId: cand.contest_id,
      contestTitle: DEFAULT_CONTESTS[0].title,
      candidateId: cand.id,
      sbd: cand.sbd,
      fullName: cand.full_name,
      unitName: cand.unit_name,
      groupName: cand.group_name,
      roomName: cand.room_name,
      prize: cand.prize,
      finalRank: cand.final_rank,
      finalScore: cand.final_score,
      appealNote: cand.appeal_note,
      roundScores: [
        {
          roundName: 'Vòng chung kết',
          totalScore: cand.final_score,
          comment: 'Thực hành nghi thức chững chạc, khẩu lệnh to rõ.',
        },
      ],
      resultsPublished: true,
      lookupOpen: true,
    });
  }

  // 12. Congress, Delegates, Wishes & 2/5 QR attendance check-ins
  batch.set(doc(db, 'congresses', '1'), {
    id: DEFAULT_CONGRESS.id,
    schoolYearId: DEFAULT_CONGRESS.school_year_id,
    title: DEFAULT_CONGRESS.title,
    term: DEFAULT_CONGRESS.term,
    theme: DEFAULT_CONGRESS.theme,
    eventDate: DEFAULT_CONGRESS.event_date,
    location: DEFAULT_CONGRESS.location,
    bannerUrl: DEFAULT_CONGRESS.banner_url,
    programText: DEFAULT_CONGRESS.program_text,
    summaryReport: DEFAULT_CONGRESS.summary_report,
    directionText: DEFAULT_CONGRESS.direction_text,
    resolutionText: DEFAULT_CONGRESS.resolution_text,
    minutesText: DEFAULT_CONGRESS.minutes_text,
    electionResultsJson: DEFAULT_CONGRESS.election_results_json,
    isActive: true,
  });

  for (const d of DEFAULT_CONGRESS_DELEGATES) {
    batch.set(doc(db, 'congress_delegates', String(d.id)), {
      id: d.id,
      congressId: d.congress_id,
      memberId: d.member_id,
      teamId: d.team_id,
      delegateCode: d.delegate_code,
      fullName: d.full_name,
      unitName: d.unit_name,
      category: d.category,
      position: d.position,
      qrToken: d.qr_token,
    });
    if (d.id <= 2) {
      batch.set(doc(db, 'qr_attendance', `congress_1_PhienChinh_${d.id}`), {
        id: d.id,
        entityType: 'congress',
        entityId: 1,
        sessionLabel: 'Phiên chính',
        targetId: d.id,
        qrToken: d.qr_token,
        status: 'Có mặt',
        method: 'QR',
        checkedBy: 1,
        checkedAt: nowIso,
      });
    }
  }

  for (const w of DEFAULT_CONGRESS_WISHES) {
    batch.set(doc(db, 'congress_wishes', String(w.id)), {
      id: w.id,
      congressId: w.congress_id,
      senderName: w.sender_name,
      senderUnit: w.sender_unit,
      message: w.message,
      status: w.status,
      createdAt: w.created_at,
    });
  }

  // 13. Events, Clubs, Duty & Tasks
  for (const ev of DEFAULT_EVENTS) {
    batch.set(doc(db, 'events', String(ev.id)), {
      id: ev.id,
      schoolYearId: 1,
      title: ev.title,
      eventType: ev.event_type,
      description: ev.description,
      startAt: ev.start_at,
      endAt: ev.end_at,
      location: ev.location,
      organizer: ev.organizer,
      status: ev.status,
      maxParticipants: ev.max_participants,
      isPublic: true,
    });
  }

  for (const cl of DEFAULT_CLUBS) {
    batch.set(doc(db, 'clubs', String(cl.id)), {
      id: cl.id,
      name: cl.name,
      description: cl.description,
      scheduleText: cl.schedule_text,
      leadName: cl.lead_name,
      isActive: true,
    });
  }

  batch.set(doc(db, 'club_members', '1'), {
    id: 1,
    clubId: 1,
    fullName: 'Nguyễn Thanh Trúc',
    unitName: 'Chi đội 8A1',
    role: 'Chủ nhiệm CLB',
    qrToken: 'CLB-202600000001',
  });

  batch.set(doc(db, 'duty_schedules', '1'), {
    id: 1,
    schoolYearId: 1,
    dutyDate: '2026-09-28',
    dutyType: 'Trực Sao đỏ đầu giờ',
    area: 'Cổng trường & Dãy A, B',
    targetTeams: 'Khối 6, 7, 8, 9',
    assignedTo: 'Đội Sao đỏ (Võ Ngọc Diệp phụ trách)',
    note: 'Kiểm tra khăn quàng đỏ và vệ sinh trước 07:05',
  });

  batch.set(doc(db, 'tasks', '1'), {
    id: 1,
    title: 'Tổng hợp sổ đầu bài và điểm thi đua Tuần 3',
    description: 'Kiểm tra xác nhận chữ ký các lớp trước 16:30 thứ Sáu.',
    assignedRoleCode: 'bch_liendoi',
    dueDate: '2026-09-26',
    status: 'Đang thực hiện',
    evidenceNote: '',
    createdBy: 1,
  });

  // 14. Posts, Documents, Media
  for (const p of DEFAULT_POSTS) {
    batch.set(doc(db, 'posts', String(p.id)), {
      id: p.id,
      postType: p.post_type,
      category: p.category,
      title: p.title,
      summary: p.summary,
      content: p.content,
      coverUrl: p.cover_url,
      attachmentUrl: p.attachment_url,
      isPinned: p.is_pinned === 1,
      status: p.status,
      scheduledAt: null,
      publishedAt: p.published_at,
      views: p.views,
      authorName: p.author_name,
    });
  }

  for (const d of DEFAULT_DOCUMENTS) {
    batch.set(doc(db, 'documents', String(d.id)), {
      id: d.id,
      folder: d.folder,
      title: d.title,
      docType: d.doc_type,
      fileUrl: d.file_url,
      description: d.description,
      visibility: d.visibility,
      createdAt: d.created_at,
    });
  }

  for (const m of DEFAULT_MEDIA) {
    batch.set(doc(db, 'media_items', String(m.id)), {
      id: m.id,
      albumName: m.album_name,
      mediaType: m.media_type,
      title: m.title,
      url: m.url,
      isPublic: true,
      createdAt: nowIso,
    });
  }

  // 15. Forms & Online Tests (splitting private online_tests vs hashed public_tests)
  for (const f of DEFAULT_FORMS) {
    batch.set(doc(db, 'forms', String(f.id)), {
      id: f.id,
      title: f.title,
      formType: f.form_type,
      description: f.description,
      shareCode: f.share_code,
      targetScope: f.target_scope,
      isAnonymous: f.is_anonymous === 1,
      isActive: true,
      fields: f.fields,
    });
  }

  for (const t of DEFAULT_TESTS) {
    batch.set(doc(db, 'online_tests', String(t.id)), {
      id: t.id,
      title: t.title,
      topic: t.topic,
      badgeId: t.badge_id,
      testCode: t.test_code,
      durationMinutes: t.duration_minutes,
      maxAttempts: t.max_attempts,
      shuffleQuestions: t.shuffle_questions === 1,
      isPublished: t.is_published === 1,
      questions: t.questions,
    });

    const hashedQuestions = await Promise.all(
      t.questions.map(async (q) => ({
        id: q.id,
        type: q.type,
        prompt: q.prompt,
        options: q.options || [],
        points: q.points,
        answerHash: q.answer ? await hashAnswerAsync(t.test_code, q.id, q.answer) : '',
      })),
    );
    batch.set(doc(db, 'public_tests', t.test_code), {
      id: t.id,
      title: t.title,
      topic: t.topic,
      badgeId: t.badge_id,
      testCode: t.test_code,
      durationMinutes: t.duration_minutes,
      maxAttempts: t.max_attempts,
      shuffleQuestions: t.shuffle_questions === 1,
      isPublished: true,
      questions: hashedQuestions,
    });
  }

  // 16. Plans, Certificates, Equipment, Finance, Notifications, Audit Log
  batch.set(doc(db, 'plans_reports', '1'), {
    id: 1,
    schoolYearId: 1,
    planType: 'Kế hoạch năm học',
    title: '100% Chi đội đạt danh hiệu Chi đội Mạnh & 3 Tốt',
    targetValue: '8/8 Chi đội',
    progressPct: 75,
    dueDate: '2027-05-15',
    status: 'Đang thực hiện',
    notes: 'Đang theo dõi sát điểm thi đua hàng tuần.',
  });

  for (const cert of DEFAULT_CERTIFICATES) {
    batch.set(doc(db, 'certificates', cert.verify_code), {
      id: cert.id,
      schoolYearId: cert.school_year_id,
      certType: cert.cert_type,
      recipientName: cert.recipient_name,
      recipientUnit: cert.recipient_unit,
      memberId: cert.member_id,
      achievementTitle: cert.achievement_title,
      issuedDate: cert.issued_date,
      verifyCode: cert.verify_code,
      isRevoked: false,
    });
  }

  batch.set(doc(db, 'equipment', '1'), {
    id: 1,
    name: 'Bộ trống Đội chuyên dùng (1 trống cái, 4 trống con)',
    category: 'Nhạc cụ Nghi thức',
    quantity: 3,
    conditionStatus: 'Tốt',
    borrowStatus: 'Sẵn sàng',
    borrowedBy: '',
    custodian: 'CLB Trống Kèn',
    updatedAt: nowIso,
  });

  batch.set(doc(db, 'finance_entries', '1'), {
    id: 1,
    schoolYearId: 1,
    entryType: 'Thu',
    category: 'Kế hoạch nhỏ',
    title: 'Thu quỹ phong trào Kế hoạch nhỏ đợt 1',
    amount: 4500000,
    entryDate: '2026-09-25',
    activityName: 'Phong trào Kế hoạch nhỏ',
    voucherRef: 'PT-2026-01',
    status: 'Đã duyệt',
    createdBy: 1,
  });

  batch.set(doc(db, 'notifications', '1'), {
    id: 1,
    title: 'Chào mừng năm học mới 2026 - 2027',
    body: 'Hệ thống Quản lý Liên đội Trường THCS Hậu Giang đã đồng bộ dữ liệu trên đám mây Firebase.',
    targetScope: 'all',
    targetValue: '',
    isImportant: true,
    createdBy: 1,
    createdAt: nowIso,
  });

  batch.set(doc(db, 'audit_logs', '1'), {
    id: 1,
    userId: 1,
    username: 'admin',
    action: 'INIT_SYSTEM',
    module: 'system_config',
    targetId: 'seeded',
    detail: 'Khởi tạo dữ liệu chuẩn Liên đội THCS Hậu Giang trên Firebase Firestore',
    createdAt: nowIso,
  });

  // 17. Cached public portal snapshot + sequence counters + sentinel
  batch.set(doc(db, 'public_config', 'portal'), {
    ...defaultPortal,
    updatedAt: nowIso,
  });

  batch.set(doc(db, 'system_meta', 'counters'), {
    nextId: 100,
    updatedAt: nowIso,
  });

  batch.set(doc(db, 'system_meta', 'seeded'), {
    seededBy: emailLower,
    seededAt: nowIso,
    version: 1,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'system_meta/seeded');
  }
}
