function PublicLayout({ children }) {
  return <main className="public-layout"><a className="public-brand" href="/login">PulseWorks<span>AI</span></a>{children}<footer className="public-footer">© {new Date().getFullYear()} PulseWorks AI</footer></main>;
}

export default PublicLayout;
