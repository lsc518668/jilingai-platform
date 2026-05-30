interface ToolPageProps {
  title: string;
  desc: string;
  icon: string;
}

export default function ToolPage({ title, desc, icon }: ToolPageProps) {
  return (
    <div className="route-page-inner">
      <div className="tool-page-header">
        <div className="tool-page-icon">
          <i className={icon}></i>
        </div>
        <h2>{title}</h2>
        <p>{desc}</p>
      </div>
      <div className="tool-page-placeholder">
        <div className="placeholder-card">
          <div className="placeholder-icon"><i className="ri-tools-line"></i></div>
          <h3>功能开发中</h3>
          <p>该功能模块正在建设中，敬请期待...</p>
        </div>
      </div>
    </div>
  );
}
