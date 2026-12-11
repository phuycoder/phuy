import type { PortalPayload } from '../types';
import { DEFAULT_EMULATION_CONFIG } from './emulation';

export const DEFAULT_SETTINGS: Record<string, string> = {
  site_name: 'HỆ THỐNG QUẢN LÝ LIÊN ĐỘI TRƯỜNG THCS HẬU GIANG',
  unit_name: 'Liên đội Trường THCS Hậu Giang',
  school_name: 'Trường THCS Hậu Giang',
  address: 'Phường 11, Quận 6, TP. Hồ Chí Minh',
  email: 'liendoi.thcshaugiang@edu.vn',
  phone: '(028) 3875 1234',
  primary_color: '#C8102E',
  accent_color: '#D97706',
  logo_url: '/icon.svg',
  banner_url: '/src/assets/images/hero_liendoi_banner_1796967643392.jpg',
  school_year_theme: 'Thiếu nhi Hậu Giang – Vững bước tiến vào kỷ nguyên mới',
  maintenance_mode: 'false',
  public_portal_enabled: 'true',
  emulation_config_json: JSON.stringify(DEFAULT_EMULATION_CONFIG),
  homepage_sections_json: JSON.stringify([
    { key: 'announcements', label: 'Thông báo quan trọng', enabled: true },
    { key: 'emulation', label: 'Kết quả thi đua tuần & tháng', enabled: true },
    { key: 'contests', label: 'Các hội thi đang diễn ra', enabled: true },
    { key: 'news', label: 'Tin tức hoạt động', enabled: true },
    { key: 'schedule', label: 'Lịch hoạt động sắp tới', enabled: true },
    { key: 'gallery', label: 'Thư viện hình ảnh', enabled: true },
  ]),
};

export const DEFAULT_CURRENT_YEAR = {
  id: 1,
  name: '2026 - 2027',
  theme: 'Thiếu nhi Hậu Giang – Vững bước tiến vào kỷ nguyên mới',
  start_date: '2026-09-05',
  end_date: '2027-05-31',
  is_current: 1,
  is_archived: 0,
};

export const DEFAULT_TEAMS_SEED = [
  { id: 1, school_year_id: 1, name: '6A1', grade: 6, emulation_group: 'Tăng cường', class_type: 'Tăng cường', gvcn_name: 'Cô Nguyễn Thị Minh Châu', leader_name: 'Trần Bảo An', target_size: 40, is_archived: 0 },
  { id: 2, school_year_id: 1, name: '6A2', grade: 6, emulation_group: 'Đại trà', class_type: 'Đại trà', gvcn_name: 'Thầy Lê Hoàng Nam', leader_name: 'Nguyễn Ngọc Hân', target_size: 40, is_archived: 0 },
  { id: 3, school_year_id: 1, name: '7A1', grade: 7, emulation_group: 'Tăng cường', class_type: 'Tăng cường', gvcn_name: 'Cô Phạm Thu Hà', leader_name: 'Lê Minh Khôi', target_size: 40, is_archived: 0 },
  { id: 4, school_year_id: 1, name: '7A2', grade: 7, emulation_group: 'Đại trà', class_type: 'Đại trà', gvcn_name: 'Cô Võ Ngọc Bích', leader_name: 'Đỗ Gia Hân', target_size: 40, is_archived: 0 },
  { id: 5, school_year_id: 1, name: '8A1', grade: 8, emulation_group: 'Tăng cường', class_type: 'Tăng cường', gvcn_name: 'Thầy Trần Quốc Bảo', leader_name: 'Huỳnh Tấn Phát', target_size: 40, is_archived: 0 },
  { id: 6, school_year_id: 1, name: '8A2', grade: 8, emulation_group: 'Đại trà', class_type: 'Đại trà', gvcn_name: 'Cô Đặng Thanh Thảo', leader_name: 'Bùi Phương Linh', target_size: 40, is_archived: 0 },
  { id: 7, school_year_id: 1, name: '9A1', grade: 9, emulation_group: 'Tăng cường', class_type: 'Tăng cường', gvcn_name: 'Cô Lý Kim Tuyến', leader_name: 'Phạm Hoàng Quân', target_size: 40, is_archived: 0 },
  { id: 8, school_year_id: 1, name: '9A2', grade: 9, emulation_group: 'Đại trà', class_type: 'Đại trà', gvcn_name: 'Thầy Ngô Văn Hùng', leader_name: 'Võ Thị Thu Trang', target_size: 40, is_archived: 0 },
];

export const DEFAULT_MEMBERS_SEED = [
  ['Trần Bảo An', 'Nữ', 'Chi đội trưởng'],
  ['Nguyễn Minh Trí', 'Nam', 'Chi đội phó'],
  ['Lê Thảo Vy', 'Nữ', 'Đội viên'],
  ['Nguyễn Ngọc Hân', 'Nữ', 'Chi đội trưởng'],
  ['Phạm Quốc Đạt', 'Nam', 'Đội viên'],
  ['Trần Khánh Linh', 'Nữ', 'Đội viên'],
  ['Lê Minh Khôi', 'Nam', 'Chi đội trưởng'],
  ['Võ Ngọc Diệp', 'Nữ', 'Liên đội phó'],
  ['Hoàng Gia Bảo', 'Nam', 'Đội viên'],
  ['Đỗ Gia Hân', 'Nữ', 'Chi đội trưởng'],
  ['Bùi Đức Thịnh', 'Nam', 'Đội viên'],
  ['Trương Mỹ Anh', 'Nữ', 'Đội viên'],
  ['Huỳnh Tấn Phát', 'Nam', 'Chi đội trưởng'],
  ['Nguyễn Thanh Trúc', 'Nữ', 'Liên đội trưởng'],
  ['Phan Nhật Minh', 'Nam', 'Đội viên'],
  ['Bùi Phương Linh', 'Nữ', 'Chi đội trưởng'],
  ['Đoàn Gia Huy', 'Nam', 'Đội viên'],
  ['Lâm Bảo Ngọc', 'Nữ', 'Đội viên'],
  ['Phạm Hoàng Quân', 'Nam', 'Chi đội trưởng'],
  ['Trần Yến Nhi', 'Nữ', 'Ủy viên BCH'],
  ['Ngô Anh Khoa', 'Nam', 'Đội viên'],
  ['Võ Thị Thu Trang', 'Nữ', 'Chi đội trưởng'],
  ['Đinh Hữu Phước', 'Nam', 'Đội viên'],
  ['Mai Phương Thảo', 'Nữ', 'Đội viên'],
].map(([full_name, gender, position], idx) => {
  const team = DEFAULT_TEAMS_SEED[Math.floor(idx / 3)];
  const birthYear = 2026 - (team.grade + 5);
  return {
    id: idx + 1,
    school_year_id: 1,
    team_id: team.id,
    team_name: team.name,
    grade: team.grade,
    student_code: `HG26${String(idx + 1).padStart(4, '0')}`,
    full_name,
    dob: `${birthYear}-0${(idx % 9) + 1}-15`,
    gender,
    position,
    join_date: '2023-05-19',
    status: 'Đang sinh hoạt',
    qr_token: `DV-2026000000000${String(idx + 1).padStart(3, '0')}`,
  };
});

export function buildWeek3Rankings() {
  const baseScores = [9.8, 8.9, 9.4, 8.5, 9.7, 8.8, 9.5, 9.0];
  return DEFAULT_TEAMS_SEED.map((t, idx) => ({
    teamId: t.id,
    teamName: t.name,
    grade: t.grade,
    emulationGroup: t.emulation_group,
    soDauBaiScore: baseScores[idx],
    totalPeriods: 28,
    violationDeduction: idx === 1 ? 0.5 : 0,
    goodDeedBonus: idx === 4 ? 1.5 : 0,
    movementBonus: idx === 0 ? 2.0 : idx === 4 ? 1.5 : 0,
    manualBonus: idx % 3 === 0 ? 0.5 : 0,
    manualDeduction: 0,
    totalScore:
      Math.round(
        (baseScores[idx] +
          (idx === 4 ? 1.5 : 0) +
          (idx === 0 ? 2.0 : idx === 4 ? 1.5 : 0) +
          (idx % 3 === 0 ? 0.5 : 0) -
          (idx === 1 ? 0.5 : 0)) *
          100,
      ) / 100,
    classification: 'Xuất sắc',
    rank: 1,
    rankDelta: idx === 4 ? 2 : idx === 0 ? 0 : -1,
    hasFlag: false,
  }))
    .sort((a, b) => b.totalScore - a.totalScore)
    .map((r, i) => ({ ...r, rank: i + 1, hasFlag: i < 3 }));
}

export const DEFAULT_POSTS: PortalPayload['posts'] = [
  {
    id: 1,
    post_type: 'Thông báo',
    category: 'Thông báo hội thi',
    title: 'Kế hoạch tổ chức Hội thi Chỉ huy Đội giỏi năm học 2026 - 2027',
    summary: 'Các Chi đội hoàn tất đăng ký thí sinh trước ngày 10/10/2026 để Ban Tổ chức cấp Số báo danh và mã QR dự thi.',
    content: 'Liên đội Trường THCS Hậu Giang triển khai kế hoạch Hội thi Chỉ huy Đội giỏi cấp Liên đội nhằm đánh giá năng lực thực hành nghi thức Đội và kỹ năng sinh hoạt tập thể của Ban Chỉ huy các Chi đội.',
    cover_url: '/src/assets/images/contest_chihuy_doi_1796967644538.jpg',
    attachment_url: '',
    is_pinned: 1,
    status: 'Đã công bố',
    published_at: '2026-09-25T07:00:00.000Z',
    views: 248,
    author_name: 'Tổng phụ trách Đội',
  },
  {
    id: 2,
    post_type: 'Thông báo',
    category: 'Thông báo kết quả',
    title: 'Công bố bảng xếp hạng thi đua Tuần 3 và danh sách Chi đội đạt cờ thi đua',
    summary: 'Chúc mừng các Chi đội 8A1, 6A1 và 9A1 đã xuất sắc dẫn đầu bảng xếp hạng thi đua Tuần 3.',
    content: 'Ban Thi đua Liên đội công bố kết quả tổng hợp điểm sổ đầu bài, nề nếp, việc tốt và phong trào Kế hoạch nhỏ Tuần 3. Đề nghị các Chi đội tiếp tục phát huy tinh thần tự quản.',
    cover_url: '',
    attachment_url: '',
    is_pinned: 1,
    status: 'Đã công bố',
    published_at: '2026-09-26T08:00:00.000Z',
    views: 194,
    author_name: 'Ban Thi đua Liên đội',
  },
  {
    id: 3,
    post_type: 'Tin tức',
    category: 'Hoạt động Liên đội',
    title: 'Liên đội THCS Hậu Giang phát động chủ điểm năm học mới và phong trào Kế hoạch nhỏ',
    summary: 'Hơn 1.200 đội viên hào hứng tham gia lễ phát động phong trào Kế hoạch nhỏ và Nghìn việc tốt ngay trong tháng 9.',
    content: 'Sáng thứ Hai đầu tuần, dưới sân cờ Trường THCS Hậu Giang, Liên đội đã tổ chức lễ phát động chủ điểm năm học 2026 - 2027 với nhiều hoạt động thiết thực gắn liền với chuyển đổi số công tác Đội.',
    cover_url: '/src/assets/images/hero_liendoi_banner_1796967643392.jpg',
    attachment_url: '',
    is_pinned: 0,
    status: 'Đã công bố',
    published_at: '2026-09-20T07:30:00.000Z',
    views: 312,
    author_name: 'CLB Nhiếp ảnh & Truyền thông',
  },
  {
    id: 4,
    post_type: 'Tin tức',
    category: 'Gương người tốt, việc tốt',
    title: 'Tuyên dương đội viên Nguyễn Thanh Trúc (8A1) nhặt được của rơi trả người đánh mất',
    summary: 'Hành động đẹp của em Nguyễn Thanh Trúc đã lan tỏa tinh thần trung thực, nhân ái trong toàn Liên đội.',
    content: 'Trong giờ ra chơi ngày 22/09, em Nguyễn Thanh Trúc – Chi đội 8A1 đã nhặt được một chiếc ví tại khu vực cầu thang dãy B và nhanh chóng bàn giao cho phòng Giám thị để tìm người trả lại.',
    cover_url: '/src/assets/images/congress_daihoi_hall_1796967644400.jpg',
    attachment_url: '',
    is_pinned: 0,
    status: 'Đã công bố',
    published_at: '2026-09-23T09:00:00.000Z',
    views: 165,
    author_name: 'Ban Biên tập Liên đội',
  },
];

export const DEFAULT_CONTESTS: PortalPayload['contests'] = [
  {
    id: 1,
    title: 'Hội thi Chỉ huy Đội giỏi cấp Liên đội 2026',
    category: 'Chỉ huy Đội giỏi',
    description: 'Tìm kiếm và bồi dưỡng đội ngũ Chỉ huy Đội tài năng, bản lĩnh, nắm vững kỹ năng Nghi thức Đội và xử lý tình huống.',
    rules: 'Mỗi Chi đội cử ít nhất 01 Chi đội trưởng/phó dự thi 3 phần: Kiến thức Đội, Thực hành Nghi thức, Kỹ năng trại & nút dây.',
    target_audience: 'Ban Chỉ huy các Chi đội khối 6, 7, 8, 9',
    mode: 'Cá nhân',
    start_date: '2026-10-15',
    end_date: '2026-10-25',
    reg_open_at: '2026-09-20',
    reg_close_at: '2026-10-10',
    location: 'Sân trường & Hội trường A',
    banner_url: '/src/assets/images/contest_chihuy_doi_1796967644538.jpg',
    rounds: ['Vòng sơ khảo', 'Vòng chung kết'],
    status: 'Đang mở',
    results_published: 1,
    lookup_open: 1,
    scoring_aggregation: 'average',
  },
  {
    id: 2,
    title: 'Hội thi Nghi thức Đội và Trống kèn chào mừng 20/11',
    category: 'Nghi thức Đội',
    description: 'Nâng cao chất lượng thực hành Nghi thức Đội và phong trào văn nghệ truyền thống chào mừng Ngày Nhà giáo Việt Nam.',
    rules: 'Mỗi Chi đội thành lập 1 đội hình 24 đội viên thực hiện đủ bài trống chào cờ, hành tiến và chỉnh đốn đội ngũ.',
    target_audience: 'Tất cả các Chi đội khối 6, 7, 8, 9',
    mode: 'Tập thể',
    start_date: '2026-11-12',
    end_date: '2026-11-18',
    reg_open_at: '2026-10-20',
    reg_close_at: '2026-11-08',
    location: 'Sân trường THCS Hậu Giang',
    banner_url: '/src/assets/images/hero_liendoi_banner_1796967643392.jpg',
    rounds: ['Vòng thi khối', 'Chung kết toàn trường'],
    status: 'Đang mở',
    results_published: 0,
    lookup_open: 1,
    scoring_aggregation: 'average',
  },
];

export const DEFAULT_CONTEST_CRITERIA = [
  { id: 1, contest_id: 1, name: 'Kiến thức lịch sử Đội & Điều lệ', max_score: 10, weight: 1, sort_order: 1 },
  { id: 2, contest_id: 1, name: 'Thực hành khẩu lệnh & Nghi thức Đội', max_score: 10, weight: 2, sort_order: 2 },
  { id: 3, contest_id: 1, name: 'Kỹ năng truyền tin & Nút dây', max_score: 10, weight: 1, sort_order: 3 },
];

export const DEFAULT_CONTEST_CANDIDATES = [
  { id: 1, contest_id: 1, member_id: 1, team_id: 1, sbd: 'CHD001', lookup_code: 'HG1001', full_name: 'Trần Bảo An', unit_name: 'Chi đội 6A1', group_name: 'Bảng A', room_name: 'Phòng 1', qr_token: 'TS-2026000000000001', approval_status: 'Đã duyệt', prize: 'Giải Nhất', final_rank: 1, final_score: 28.5, appeal_note: '' },
  { id: 2, contest_id: 1, member_id: 7, team_id: 3, sbd: 'CHD002', lookup_code: 'HG1002', full_name: 'Lê Minh Khôi', unit_name: 'Chi đội 7A1', group_name: 'Bảng A', room_name: 'Phòng 1', qr_token: 'TS-2026000000000002', approval_status: 'Đã duyệt', prize: 'Giải Nhì', final_rank: 2, final_score: 27.0, appeal_note: '' },
  { id: 3, contest_id: 1, member_id: 13, team_id: 5, sbd: 'CHD003', lookup_code: 'HG1003', full_name: 'Huỳnh Tấn Phát', unit_name: 'Chi đội 8A1', group_name: 'Bảng B', room_name: 'Phòng 2', qr_token: 'TS-2026000000000003', approval_status: 'Đã duyệt', prize: 'Giải Ba', final_rank: 3, final_score: 26.2, appeal_note: '' },
  { id: 4, contest_id: 1, member_id: 19, team_id: 7, sbd: 'CHD004', lookup_code: 'HG1004', full_name: 'Phạm Hoàng Quân', unit_name: 'Chi đội 9A1', group_name: 'Bảng B', room_name: 'Phòng 2', qr_token: 'TS-2026000000000004', approval_status: 'Đã duyệt', prize: 'Khuyến khích', final_rank: 4, final_score: 24.8, appeal_note: '' },
];

export const DEFAULT_CONGRESS = {
  id: 1,
  school_year_id: 1,
  title: 'Đại hội Liên đội Trường THCS Hậu Giang',
  term: 'Nhiệm kỳ 2026 - 2027',
  theme: 'Thiếu nhi Hậu Giang – Chăm ngoan, học giỏi, tiếp bước cha anh',
  event_date: '2026-10-10',
  location: 'Hội trường Trường THCS Hậu Giang',
  banner_url: '/src/assets/images/congress_daihoi_hall_1796967644400.jpg',
  program_text: '07:30 Đón đại biểu & Điểm danh QR\n08:00 Chào cờ theo Nghi thức Đội\n08:20 Báo cáo tổng kết nhiệm kỳ cũ\n09:00 Bầu Ban Chỉ huy Liên đội nhiệm kỳ mới',
  summary_report: 'Trong nhiệm kỳ vừa qua, Liên đội đạt danh hiệu Liên đội Xuất sắc cấp Quận, 100% Chi đội đạt danh hiệu Chi đội 3 tốt.',
  direction_text: 'Phấn đấu 100% đội viên hoàn thành chương trình Rèn luyện đội viên, tổ chức tối thiểu 6 sân chơi kỹ năng số.',
  resolution_text: 'Đại hội nhất trí thông qua Nghị quyết nhiệm kỳ 2026 - 2027 với 100% đại biểu biểu quyết tán thành.',
  minutes_text: '',
  election_results_json: JSON.stringify([
    { name: 'Nguyễn Thanh Trúc', unit: '8A1', role: 'Liên đội trưởng', votes: '98%' },
    { name: 'Võ Ngọc Diệp', unit: '7A1', role: 'Liên đội phó', votes: '94%' },
    { name: 'Trần Yến Nhi', unit: '9A1', role: 'Ủy viên BCH', votes: '91%' },
  ]),
  is_active: 1,
};

export const DEFAULT_CONGRESS_DELEGATES = [
  { id: 1, congress_id: 1, member_id: 14, team_id: 5, delegate_code: 'DB001', full_name: 'Nguyễn Thanh Trúc', unit_name: 'Chi đội 8A1', category: 'Ban tổ chức', position: 'Liên đội trưởng', qr_token: 'DH-2026000000000001' },
  { id: 2, congress_id: 1, member_id: 8, team_id: 3, delegate_code: 'DB002', full_name: 'Võ Ngọc Diệp', unit_name: 'Chi đội 7A1', category: 'Đại biểu chính thức', position: 'Liên đội phó', qr_token: 'DH-2026000000000002' },
  { id: 3, congress_id: 1, member_id: 1, team_id: 1, delegate_code: 'DB003', full_name: 'Trần Bảo An', unit_name: 'Chi đội 6A1', category: 'Đại biểu chính thức', position: 'Chi đội trưởng', qr_token: 'DH-2026000000000003' },
  { id: 4, congress_id: 1, member_id: 19, team_id: 7, delegate_code: 'DB004', full_name: 'Phạm Hoàng Quân', unit_name: 'Chi đội 9A1', category: 'Đại biểu chính thức', position: 'Chi đội trưởng', qr_token: 'DH-2026000000000004' },
  { id: 5, congress_id: 1, member_id: null, team_id: null, delegate_code: 'KM001', full_name: 'Cô Nguyễn Thị Lan Anh', unit_name: 'Ban Giám hiệu', category: 'Khách mời', position: 'Hiệu trưởng', qr_token: 'KM-2026000000000005' },
];

export const DEFAULT_CONGRESS_WISHES = [
  { id: 1, congress_id: 1, sender_name: 'Tập thể Chi đội 6A1', sender_unit: 'Khối 6', message: 'Chúc Đại hội Liên đội Trường THCS Hậu Giang nhiệm kỳ 2026 - 2027 thành công rực rỡ!', status: 'Đã duyệt', created_at: '2026-10-08T07:00:00.000Z' },
  { id: 2, congress_id: 1, sender_name: 'Thầy Trần Quốc Bảo', sender_unit: 'GVCN 8A1', message: 'Chúc các em Ban Chỉ huy nhiệm kỳ mới luôn đoàn kết, sáng tạo và dẫn dắt phong trào Đội ngày càng vững mạnh.', status: 'Đã duyệt', created_at: '2026-10-08T07:30:00.000Z' },
];

export const DEFAULT_EVENTS: PortalPayload['events'] = [
  {
    id: 1,
    title: 'Tập huấn Ban Chỉ huy Chi đội về chuyển đổi số & kỹ năng Nghi thức',
    event_type: 'Lịch tập huấn',
    description: 'Hướng dẫn Chi đội trưởng sử dụng hệ thống theo dõi thi đua và thực hành chuẩn Nghi thức Đội.',
    start_at: '2026-10-18 14:00',
    end_at: '2026-10-18 16:30',
    location: 'Phòng Đa năng B1',
    organizer: 'Tổng phụ trách Đội',
    status: 'Sắp diễn ra',
    max_participants: 120,
  },
  {
    id: 2,
    title: 'Sinh hoạt truyền thống kỷ niệm Ngày thành lập Hội LHTN Việt Nam',
    event_type: 'Sinh hoạt Đội',
    description: 'Giao lưu nhân chứng lịch sử và thi rung chuông vàng tìm hiểu truyền thống.',
    start_at: '2026-10-15 07:15',
    end_at: '2026-10-15 08:30',
    location: 'Sân trường THCS Hậu Giang',
    organizer: 'Ban Chỉ huy Liên đội',
    status: 'Sắp diễn ra',
    max_participants: 120,
  },
];

export const DEFAULT_CLUBS = [
  { id: 1, name: 'Câu lạc bộ Chỉ huy Đội', description: 'Bồi dưỡng kỹ năng lãnh đạo, tổ chức sinh hoạt tập thể và Nghi thức Đội.', schedule_text: 'Thứ Bảy hàng tuần · 14:00 - 15:30', lead_name: 'Nguyễn Thanh Trúc', is_active: 1 },
  { id: 2, name: 'Câu lạc bộ Trống Kèn', description: 'Luyện tập nghi lễ chào cờ, hành tiến và biểu diễn nghệ thuật trống kèn.', schedule_text: 'Thứ Tư & Thứ Sáu · 16:30 - 17:30', lead_name: 'Lê Minh Khôi', is_active: 1 },
  { id: 3, name: 'Đội Sao đỏ', description: 'Kiểm tra nề nếp đầu giờ, đồng phục và vệ sinh các Chi đội.', schedule_text: 'Thứ Hai đến Thứ Sáu · 06:45 - 07:10', lead_name: 'Võ Ngọc Diệp', is_active: 1 },
  { id: 4, name: 'Câu lạc bộ Nhiếp ảnh & Truyền thông', description: 'Ghi hình hoạt động Liên đội và biên tập tin bài cổng thông tin.', schedule_text: 'Thứ Năm hàng tuần · 16:30 - 17:30', lead_name: 'Trần Yến Nhi', is_active: 1 },
];

export const DEFAULT_DOCUMENTS = [
  {
    id: 1,
    folder: 'Tài liệu Nghi thức Đội',
    title: 'Hướng dẫn thực hành Nghi thức Đội TNTP Hồ Chí Minh (Sửa đổi)',
    doc_type: 'PDF',
    file_url: '/api/documents/sample/nghi-thuc-doi',
    description: 'Tài liệu chuẩn hóa đội hình, đội ngũ và 7 yêu cầu đối với đội viên.',
    visibility: 'Công khai',
    created_at: '2026-09-10T07:00:00.000Z',
  },
  {
    id: 2,
    folder: 'Văn bản, kế hoạch',
    title: 'Biểu mẫu Sổ theo dõi thi đua Chi đội hàng tuần',
    doc_type: 'XLSX',
    file_url: '/api/documents/sample/so-thi-dua',
    description: 'Mẫu bảng điểm thi đua áp dụng cho Ban Chỉ huy và Sao đỏ.',
    visibility: 'Công khai',
    created_at: '2026-09-12T07:00:00.000Z',
  },
];

export const DEFAULT_MEDIA = [
  { id: 1, album_name: 'Lễ chào cờ đầu tuần', media_type: 'image', title: 'Toàn Liên đội dự lễ chào cờ đầu năm học 2026 - 2027', url: '/src/assets/images/hero_liendoi_banner_1796967643392.jpg' },
  { id: 2, album_name: 'Hội thi Chỉ huy Đội', media_type: 'image', title: 'Đội hình trống kèn & nghi thức biểu diễn sân trường', url: '/src/assets/images/contest_chihuy_doi_1796967644538.jpg' },
  { id: 3, album_name: 'Đại hội Liên đội', media_type: 'image', title: 'Quang cảnh Đại hội Liên đội tại Hội trường nhà trường', url: '/src/assets/images/congress_daihoi_hall_1796967644400.jpg' },
];

export const DEFAULT_FORMS = [
  {
    id: 1,
    title: 'Phiếu đăng ký tham gia Câu lạc bộ Đội năm học 2026 - 2027',
    form_type: 'Đăng ký câu lạc bộ',
    description: 'Dành cho các bạn đội viên yêu thích hoạt động kỹ năng, trống kèn, truyền thông và Sao đỏ.',
    share_code: 'DK-CLB-2026',
    target_scope: 'Khối 6 - 9',
    is_anonymous: 0,
    is_active: 1,
    fields: [
      { id: 'f1', label: 'Họ và tên đội viên', type: 'short_text', required: true },
      { id: 'f2', label: 'Chi đội', type: 'dropdown', required: true, options: ['6A1', '6A2', '7A1', '7A2', '8A1', '8A2', '9A1', '9A2'] },
      { id: 'f3', label: 'Câu lạc bộ muốn đăng ký', type: 'multiple_choice', required: true, options: ['CLB Chỉ huy Đội', 'CLB Trống Kèn', 'Đội Sao đỏ', 'CLB Nhiếp ảnh & Truyền thông'] },
      { id: 'f4', label: 'Năng khiếu hoặc lý do tham gia', type: 'long_text', required: false },
    ],
  },
];

export const DEFAULT_TESTS = [
  {
    id: 1,
    title: 'Kiểm tra kiến thức Lịch sử Đội TNTP Hồ Chí Minh & Chuyên hiệu Nghi thức',
    topic: 'Kiến thức Đội',
    badge_id: 2,
    test_code: 'KT-DOI-2026',
    duration_minutes: 10,
    max_attempts: 3,
    shuffle_questions: 1,
    is_published: 1,
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'Đội Thiếu niên Tiền phong Hồ Chí Minh được thành lập vào ngày tháng năm nào?',
        options: ['15/05/1941', '26/03/1931', '19/05/1945', '02/09/1945'],
        answer: '15/05/1941',
        points: 4,
      },
      {
        id: 'q2',
        type: 'tf',
        prompt: 'Màu đỏ của khăn quàng đỏ tượng trưng cho lý tưởng cách mạng và máu của các anh hùng liệt sĩ.',
        options: ['Đúng', 'Sai'],
        answer: 'Đúng',
        points: 3,
      },
      {
        id: 'q3',
        type: 'mcq',
        prompt: 'Người Đội trưởng đầu tiên của Đội Nhi đồng Cứu quốc là ai?',
        options: ['Kim Đồng (Nông Văn Dền)', 'Võ Thị Sáu', 'Lê Văn Tám', 'Nguyễn Bá Ngọc'],
        answer: 'Kim Đồng (Nông Văn Dền)',
        points: 3,
      },
    ],
  },
];

export const DEFAULT_CERTIFICATES = [
  {
    id: 1,
    school_year_id: 1,
    cert_type: 'Giấy chứng nhận',
    recipient_name: 'Trần Bảo An',
    recipient_unit: 'Chi đội 6A1',
    member_id: 1,
    achievement_title: 'Đạt Giải Nhất Hội thi Chỉ huy Đội giỏi cấp Liên đội 2026',
    issued_date: '2026-10-26',
    verify_code: 'CN-HG-2026-001',
    is_revoked: 0,
  },
];

export function buildDefaultPortalPayload(): PortalPayload {
  return {
    settings: DEFAULT_SETTINGS,
    currentYear: DEFAULT_CURRENT_YEAR,
    stats: {
      memberCount: DEFAULT_MEMBERS_SEED.length,
      teamCount: DEFAULT_TEAMS_SEED.length,
    },
    publications: [
      {
        id: 1,
        scope_type: 'Tuần',
        scope_ref: 'Tuần 3',
        title: 'Bảng xếp hạng thi đua Tuần 3 – Năm học 2026 - 2027',
        published_at: '2026-09-26T08:00:00.000Z',
        rankings: buildWeek3Rankings(),
      },
    ],
    posts: DEFAULT_POSTS,
    events: DEFAULT_EVENTS,
    contests: DEFAULT_CONTESTS,
    clubs: DEFAULT_CLUBS,
    documents: DEFAULT_DOCUMENTS,
    media: DEFAULT_MEDIA,
    forms: DEFAULT_FORMS.map((f) => ({
      id: f.id,
      title: f.title,
      form_type: f.form_type,
      description: f.description,
      share_code: f.share_code,
      target_scope: f.target_scope,
    })),
    tests: DEFAULT_TESTS.map((t) => ({
      id: t.id,
      title: t.title,
      topic: t.topic,
      test_code: t.test_code,
      duration_minutes: t.duration_minutes,
      max_attempts: t.max_attempts,
    })),
    activeCongress: DEFAULT_CONGRESS,
    achievements: DEFAULT_CERTIFICATES.map((c) => ({
      cert_type: c.cert_type,
      recipient_name: c.recipient_name,
      recipient_unit: c.recipient_unit,
      achievement_title: c.achievement_title,
      issued_date: c.issued_date,
    })),
    bchMembers: DEFAULT_MEMBERS_SEED.filter((m) =>
      ['Liên đội trưởng', 'Liên đội phó', 'Ủy viên BCH'].includes(m.position),
    ).map((m) => ({
      full_name: m.full_name,
      position: m.position,
      team_name: m.team_name,
    })),
  };
}

export function triggerSampleDocumentDownload(fileUrl: string, title?: string): boolean {
  if (!fileUrl.startsWith('/api/documents/sample/')) return false;
  const slug = fileUrl.split('/').pop() || 'tai-lieu-doi';
  const text = `LIÊN ĐỘI TRƯỜNG THCS HẬU GIANG\nTÀI LIỆU: ${title || slug.toUpperCase()}\n\n1. Thực hiện đúng 7 yêu cầu đối với đội viên Đội TNTP Hồ Chí Minh.\n2. Chấp hành nghiêm túc nề nếp, khăn quàng đỏ và các phong trào thi đua hàng tuần.\n`;
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return true;
}
