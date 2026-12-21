import bannerStudyBudget from '../assets/images/banner_study_budget_1795072297727.webp';
import bannerExamPrep from '../assets/images/banner_exam_prep_1795072297563.webp';
import bannerDigitalLibrary from '../assets/images/banner_digital_library_1795072297690.webp';
import bannerValueCollections from '../assets/images/banner_value_collections_1795072297193.webp';
import { HomepageBannerRecord } from './storeData';

/**
 * Built-in initial promotional banners for Bikram PDF Digital Bookstore.
 * Displayed cleanly whenever Firestore `/homepage_banners` has no active scheduled banners
 * or while Firestore rules deployment is pending admin approval.
 */
export const DEFAULT_HOMEPAGE_BANNERS: HomepageBannerRecord[] = [
  {
    bannerId: 'default-study-more',
    title: 'Study More. Spend Less.',
    subtitle: 'Explore the PDF catalogue',
    description: 'Download crisp formula sheets, revision guides, and study PDFs at pocket-friendly prices.',
    imagePath: '',
    imageUrl: bannerStudyBudget,
    ctaLabel: 'Explore Books',
    ctaDestination: '#catalogSection',
    isActive: true,
    sortOrder: 1,
    desktopPosition: 'first',
    startAt: null,
    endAt: null,
  },
  {
    bannerId: 'default-exam-prep',
    title: 'Your Exam Preparation Starts Here',
    subtitle: 'Find Useful Competitive Exam PDFs',
    description: 'Explore revision notes and practice materials for competitive exams.',
    imagePath: '',
    imageUrl: bannerExamPrep,
    ctaLabel: 'Explore Exam Materials',
    ctaDestination: 'nav:competitive-exams',
    isActive: true,
    sortOrder: 2,
    desktopPosition: 'second',
    startAt: null,
    endAt: null,
  },
  {
    bannerId: 'default-digital-library',
    title: 'Knowledge at Your Fingertips',
    subtitle: 'Discover Our Digital Library',
    description: 'Instant verified PayU & UPI checkout with protected digital PDF delivery and sample previews.',
    imagePath: '',
    imageUrl: bannerDigitalLibrary,
    ctaLabel: 'Browse All Books',
    ctaDestination: '#catalogSection',
    isActive: true,
    sortOrder: 3,
    desktopPosition: 'first',
    startAt: null,
    endAt: null,
  },
  {
    bannerId: 'default-value-offers',
    title: 'Find Your Next Study Guide',
    subtitle: 'Browse available study guides',
    description: 'Compare prices, subjects and page counts before you choose.',
    imagePath: '',
    imageUrl: bannerValueCollections,
    ctaLabel: 'Browse Books',
    ctaDestination: '#catalogSection',
    isActive: true,
    sortOrder: 4,
    desktopPosition: 'second',
    startAt: null,
    endAt: null,
  },
];
