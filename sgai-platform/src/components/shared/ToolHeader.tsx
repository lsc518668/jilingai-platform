interface ToolHeaderProps {
  icon: string;
  title: string;
  desc: string;
}

export default function ToolHeader({ icon, title, desc }: ToolHeaderProps) {
  return (
    <header className="grok-header">
      <h2><i className={icon}></i>{title}</h2>
      <p>{desc}</p>
    </header>
  );
}
