import bannerStudyBudget from '../assets/images/banner_study_budget_1795072297727.jpg';
import bannerExamPrep from '../assets/images/banner_exam_prep_1795072297563.jpg';
import bannerDigitalLibrary from '../assets/images/banner_digital_library_1795072297690.jpg';
import bannerValueCollections from '../assets/images/banner_value_collections_1795072297193.jpg';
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
    subtitle: 'Digital Books Starting at Just ₹9!',
    description: 'Download crisp formula sheets, revision guides, and study PDFs at pocket-friendly prices.',
    imagePath: '',
    imageUrl: bannerStudyBudget,
    ctaLabel: 'Explore Books',
    ctaDestination: '#priceTiersSection',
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
    description: 'Curated study notes for SSC, Railway, Police, WBCS, and state competitive examinations.',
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
    title: 'Special Offers on Study Materials',
    subtitle: 'Explore Our ₹9, ₹29 and ₹49 Collections',
    description: 'Handpicked budget study editions organized strictly by real selling price tiers.',
    imagePath: '',
    imageUrl: bannerValueCollections,
    ctaLabel: 'View Offers',
    ctaDestination: 'tier:49',
    isActive: true,
    sortOrder: 4,
    desktopPosition: 'second',
    startAt: null,
    endAt: null,
  },
];
