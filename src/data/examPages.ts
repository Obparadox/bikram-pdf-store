export interface ExamPage {
  slug: string;
  navId: string;
  name: string;
  title: string;
  summary: string;
}

export const EXAM_PAGES: ExamPage[] = [
  {
    slug: 'wbpsc', navId: 'wbpsc', name: 'WBPSC',
    title: 'WBPSC Clerkship, Miscellaneous & WBCS free PDFs',
    summary: 'Free WBPSC study PDFs in Bengali and English: Clerkship and Miscellaneous notes, previous year question papers, GK and a free Clerkship mock test.',
  },
  {
    slug: 'ssc', navId: 'ssc', name: 'SSC',
    title: 'SSC CGL, CHSL, MTS & GD free PDFs',
    summary: 'Free SSC exam PDFs for CGL, CHSL, MTS and GD Constable: GK, maths, reasoning notes and practice sets you can read online or download.',
  },
  {
    slug: 'railway', navId: 'railway', name: 'Railway',
    title: 'Railway RRB NTPC, Group D & ALP free PDFs',
    summary: 'Free Railway exam PDFs for RRB NTPC, Group D and ALP: current affairs, GK, MCQ sets and solved papers in Bengali and English.',
  },
  {
    slug: 'police', navId: 'police-defence', name: 'Police',
    title: 'WB Police, KP Constable & Jail Warder free PDFs',
    summary: 'Free West Bengal Police, Kolkata Police and Jail Warder exam PDFs: question papers with answers, GK notes and practice sets.',
  },
];

export const examPageFor = (slug: string | null) => EXAM_PAGES.find((e) => e.slug === slug);
export const examPageByNav = (navId: string) => EXAM_PAGES.find((e) => e.navId === navId);
export const examPageHref = (slug: string) =>
  import.meta.env?.DEV ? `./?exam=${slug}` : `./exam-${slug}.html`;
