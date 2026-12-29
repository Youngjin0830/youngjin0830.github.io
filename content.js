// 홈페이지 내용은 이 파일에서 고칩니다. 한국어는 ko, 영어는 en입니다.
// 논문 목록은 data/publications.js에 있으며 tools/bib2js.py로 갱신합니다.
window.SITE = {
  name: { ko: "황영진", en: "Youngjin Hwang" },
  otherName: { ko: "Youngjin Hwang", en: "황영진" },
  role: { ko: "전남대학교 수학과 박사후연구원", en: "Postdoctoral Researcher, Department of Mathematics, Chonnam National University" },
  intro: {
    ko: "움직이는 경계를 계산합니다.",
    en: "Computing how interfaces move.",
  },
  email: "youngjin@jnu.ac.kr",
  links: [{ label: "GitHub", url: "https://github.com/Youngjin0830" }],
  address: { ko: "전남대학교 수학과, 광주 61186", en: "Department of Mathematics, Chonnam National University, Gwangju 61186, Republic of Korea" },

  research: [
    { figure: "spinodal", title: { ko: "상태장 모델의 수치해법", en: "Numerical methods for phase-field models" },
      text: { ko: "Allen–Cahn과 Cahn–Hilliard 방정식을 정확하고 안정적으로 풉니다.", en: "Accurate, stable solvers for the Allen–Cahn and Cahn–Hilliard equations." } },
    { figure: "planet", title: { ko: "곡면 위의 계산", en: "Computation on curved surfaces" },
      text: { ko: "휘어진 표면에서 일어나는 상분리와 유체 흐름을 계산합니다.", en: "Phase separation and fluid flow on curved surfaces." } },
    { figure: "particles", title: { ko: "다성분 유체와 입자", en: "Multi-component fluids and particles" },
      text: { ko: "섞이지 않는 유체와 입자의 움직임을 모사합니다.", en: "Simulating immiscible fluids and moving particles." } },
    { figure: "surface", title: { ko: "금융과 감염병 모델", en: "Models in finance and epidemiology" },
      text: { ko: "옵션 가격과 감염병 확산을 수학으로 설명합니다.", en: "Mathematical models of option prices and epidemics." } },
  ],

  // type: invited(초청) / oral(구두) / poster(포스터)
  talks: [
    { date: "2026-08-28", type: "poster", title: "An efficient numerical method for the high-order Allen–Cahn equation", event: "2026 PNU & CNU G-LAMP International Symposium", award: "Best Poster Award" },
    { date: "2026-08-25", type: "oral", title: "Phase-field projection method for multi-component fluid flows", event: "2026 EASIAM Annual Meeting" },
    { date: "2026-06-01", type: "invited", title: "Phase-field projection method for the multi-component Navier–Stokes–Cahn–Hilliard system", event: "National Institute for Mathematical Sciences (NIMS)" },
    { date: "2026-05-15", type: "oral", title: "Phase-field projection method for solving the multi-component fluid dynamics", event: "KSIAM 2026 Spring Conference" },
    { date: "2026-04-24", type: "oral", title: "Phase-field projection method for the Navier–Stokes–Cahn–Hilliard equation", event: "2026 Honam–KKMS Joint Conference" },
    { date: "2026-01-06", type: "invited", title: "Numerical study and computational simulation of phase-field models", event: "Chonnam National University" },
    { date: "2025-04-25", type: "poster", title: "An effective explicit scheme for the conservative Allen–Cahn equation on a cubic surface", event: "2025 KMS Spring Meeting" },
    { date: "2024-12-06", type: "poster", title: "Particle-based hybrid numerical method for solving the multi-dimensional Allen–Cahn equation", event: "2024 KSIAM Annual Meeting" },
    { date: "2024-10-25", type: "poster", title: "Monte Carlo modeling and numerical simulation of the coffee-ring effect", event: "2024 KMS Annual Meeting" },
    { date: "2024-06-22", type: "oral", title: "Fourier-spectral method for the phase-field equations", event: "2024 KKMS Annual Meeting" },
    { date: "2024-05-18", type: "poster", title: "Maximum principle preserving operator splitting method for the Allen–Cahn equation on the cubic surface", event: "2024 KSIAM Spring Conference" },
    { date: "2023-08-22", type: "poster", title: "Benchmark problems for numerical methods of the Allen–Cahn and Cahn–Hilliard equations", event: "2023 ICIAM International Congress" },
    { date: "2021-12-04", type: "poster", title: "Susceptible-Unidentified Infected-Confirmed Model for Long-Term Epidemic", event: "2021 KSIAM Annual Meeting" },
  ],

  background: [
    { period: { ko: "2025–현재", en: "2025–present" }, place: { ko: "전남대학교", en: "Chonnam National University" }, title: { ko: "수학과 박사후연구원", en: "Postdoctoral Researcher, Mathematics" } },
    { period: "2021–2025", place: { ko: "고려대학교", en: "Korea University" }, title: { ko: "이학박사, 수학", en: "Ph.D., Mathematics" },
      note: { ko: "지도교수 김준석. 학위논문: Numerical modeling and simulation of particle dynamics using particle-based and phase-field approaches", en: "Advisor: Junseok Kim. Thesis: Numerical modeling and simulation of particle dynamics using particle-based and phase-field approaches" } },
    { period: "2014–2021", place: { ko: "대구대학교", en: "Daegu University" }, title: { ko: "수학교육과 학사", en: "B.S., Mathematics Education" } },
  ],
  awards: [
    { year: 2026, title: "Best Poster Award", by: "2026 PNU & CNU G-LAMP International Symposium" },
    { year: 2024, title: "Outstanding Paper Award", by: "Korea University" },
    { year: 2023, title: "KU Graduate School Achievement Award", by: "Korea University" },
  ],
  // 사진: photos 폴더에 넣은 파일 이름과 크기, 설명. 비어 있으면 사진 영역이 보이지 않습니다.
  photos: [],
  books: [
    { year: 2023, title: { ko: "다상 유체 유동에 대한 상태장 모델링과 멀티그리드 수치기법", en: "Phase-Field Modeling and Multigrid Methods for Multiphase Flows" }, publisher: "Geobooks" },
    { year: 2022, title: { ko: "MATLAB 활용 수치해석", en: "Numerical Analysis with MATLAB" }, publisher: "Geobooks" },
    { year: 2021, title: { ko: "수학적 모델링 콘텐츠 파이썬 1", en: "Mathematical Modeling Content: Python 1" }, publisher: "Geobooks" },
    { year: 2021, title: { ko: "파이썬 코딩수학 워크북", en: "Python Coding Mathematics Workbook" }, publisher: "Geo-Academy" },
  ],
};
