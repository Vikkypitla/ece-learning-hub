
<section className="hero">
  <div className="hero-copy">
    <span className="eyebrow">
      <span className="dot" /> YOUR ECE STUDY COMPANION
    </span>

    <h1>
      Build strong concepts.<br />
      <em>Shape your future.</em>
    </h1>

    <p>
      One organized place for ECE subject notes, quick
      revision material and learning resources.
    </p>

    <div className="hero-buttons">
      <button
        className="btn primary"
        onClick={() => {
          document.getElementById('subjects')?.scrollIntoView({
            behavior: 'smooth'
          });
        }}
      >
        Explore subjects <ChevronRight size={17} />
      </button>

      {!session && (
        <button
          className="btn ghost"
          onClick={() => {
            setAuthMode('register');
            setView('auth');
            setMessage('');
          }}
        >
          Create free account
        </button>
      )}
    </div>

    <div className="hero-stats">
      <div><b>11</b><span>Core subjects</span></div>
      <div><b>2</b><span>Notes formats</span></div>
      <div><b>24/7</b><span>Learn at your pace</span></div>
    </div>
  </div>

  <div className="hero-art">
    <div className="orbit orbit1" />
    <div className="orbit orbit2" />

    <div className="chip-illustration">
      <CircuitBoard size={88} />
      <span>ECE</span>
    </div>

    <div className="float-card fc1">
      <BookOpen size={18} />
      <span>
        <b>Subject notes</b>
        <small>Learn in depth</small>
      </span>
    </div>

    <div className="float-card fc2">
      <FileText size={18} />
      <span>
        <b>Short notes</b>
        <small>Revise faster</small>
      </span>
    </div>

    <div className="float-card fc3">∑ &nbsp; V = IR</div>
  </div>
</section>
