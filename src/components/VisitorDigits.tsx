export function VisitorDigits({title}: {title: string}) {
  return (
    <iframe
      title={title}
      sandbox="allow-scripts"
      referrerPolicy="origin"
      src={import.meta.env.BASE_URL + 'visitor-counter.html'}
      width={72}
      height={26}
      className="block rounded-lg border-0 bg-white"
    />
  );
}
