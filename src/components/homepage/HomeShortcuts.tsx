import { GraduationCap, BookOpen, Gift, Landmark, Printer, Wrench, Download, Search, ArrowUpRight } from 'lucide-react';
import { useTranslate } from '../../language';
import { BookCover } from '../BookCover';
import type { BookItem } from '../../data/storeData';
import { EXAM_PAGES, examPageHref } from '../../data/examPages';

interface HeroProps {
  free: boolean; tools: boolean; services: boolean; onBrowse: (id: string) => void;
  frames?: boolean; search?: string; onSearch?: (q: string) => void;
  stats?: { books: number; free: number; categories: number };
  covers?: BookItem[]; onOpenBook?: (id: string) => void; onExam?: (navId: string) => void;
}

function HeroCovers({covers, onOpenBook}: {covers: BookItem[]; onOpenBook?: (id: string) => void}) {
  const tr = useTranslate();
  if (!covers.length) return null;
  return <div className="hero-covers" aria-label={tr('New arrivals')}>
    {covers.slice(0, 3).map((book, i) =>
      <button type="button" key={book.id} data-testid={`hero-cover-${i}`} title={book.title}
        onClick={() => onOpenBook?.(book.id)} className={`hero-cover hero-cover-${i}`}>
        <BookCover book={book} size="lg"/>
      </button>)}
    <span className="hero-badge">{tr('100% Free')}</span>
  </div>;
}

export function HomeShortcuts({free, tools, services, frames, onBrowse, search, onSearch, stats, covers = [], onOpenBook, onExam}: HeroProps) {
  const tr = useTranslate();
  const actions = [
    {label: "Catalogue", Icon: BookOpen, category: "all-books"},
    ...(free ? [{label: "Free PDFs", Icon: Download, category: "free-pdfs"}] : []),
    ...(frames ? [{label:"Frame Studio",Icon:Printer,href:"./frame-studio.html"}] : []),
    {label: "Offers", Icon: Gift, href: "#offers"},
    {label: "Loan services", Icon: Landmark, href: "#loanServices"},
    ...(tools ? [{label: "Smart Tools", Icon: Wrench, href: "#smartToolsSection"}] : []),
    ...(services ? [{label: "CSP Services", Icon: Printer, href: "#servicesSection"}] : [])
  ];
  const chip = "hero-chip";
  return <header className="hero-shell" data-testid="home-hero">
    <div className="hero-copy">
      <p className="hero-kicker"><span className="hero-dot" aria-hidden="true"/>{tr('Bikram Purkait Digital Store')}</p>
      <h1 className="hero-title">{tr("Exam PDFs & print services")}</h1>
      <p className="hero-sub">{tr("Free study PDFs for WBPSC, SSC, Railway & Police exams — read online or download, no payment needed.")}</p>
      {onSearch && <form role="search" className="hero-search" onSubmit={e => {
        e.preventDefault();
        document.getElementById('catalogSection')?.scrollIntoView({behavior: 'smooth'});
      }}>
        <Search size={20} aria-hidden="true"/>
        <input data-testid="hero-search-input" value={search || ''} onChange={e => onSearch(e.target.value)}
          placeholder={tr("Search PDFs or exams")} aria-label={tr("Search books, subjects, or exams")}/>
        <button type="submit" data-testid="hero-search-submit">{tr('Search')}</button>
      </form>}
      <div className="hero-ctas">
        <a href="./wbpsc-clerkship.html" data-testid="hero-mock-test-link" className="hero-primary">
          <GraduationCap size={19} aria-hidden="true"/>{tr("WBPSC Clerkship · Free mock test")}<ArrowUpRight size={17} aria-hidden="true"/>
        </a>
        {stats && <dl className="hero-stats" data-testid="hero-stats">
          <div><dt>{tr('PDFs')}</dt><dd>{stats.books}</dd></div>
          <div><dt>{tr('Free')}</dt><dd>{stats.free}</dd></div>
          <div><dt>{tr('Subjects')}</dt><dd>{stats.categories}</dd></div>
        </dl>}
      </div>
      <nav aria-label={tr("Quick links")} className="hero-chips">
        {actions.map(({Icon, label, ...action}) => {
          const content = <><Icon size={16} aria-hidden="true"/><span>{tr(label)}</span></>;
          const id = 'hero-link-' + label.toLowerCase().replace(/\s+/g, '-');
          return action.category
            ? <button type="button" key={label} data-testid={id} className={chip} onClick={() => onBrowse(action.category!)}>{content}</button>
            : <a key={label} data-testid={id} className={chip} href={action.href}>{content}</a>;
        })}
      </nav>
      <nav aria-label={tr("Exam PDFs")} className="hero-exams">
        <span>{tr("Exam PDFs")}</span>
        {EXAM_PAGES.map(e => <a key={e.slug} data-testid={`hero-exam-${e.slug}`} href={examPageHref(e.slug)}
          onClick={ev => { if (onExam && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey) { ev.preventDefault(); onExam(e.navId); } }}>{e.name}</a>)}
      </nav>
    </div>
    <HeroCovers covers={covers} onOpenBook={onOpenBook}/>
  </header>;
}
