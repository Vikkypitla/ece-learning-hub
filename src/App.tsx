
import { useEffect, useMemo, useState } from 'react';
import { supabase, configured } from './supabase';
import {
  BookOpen, Search, LogIn, LogOut, Upload, Trash2, FileText,
  Menu, X, ShieldCheck, ChevronRight,
  LockKeyhole, BookMarked, CircuitBoard, ArrowLeft
} from 'lucide-react';

type Subject = {
  id: string;
  name: string;
  description: string;
  icon: string;
};

type Material = {
  id: string;
  subject_id: string;
  kind: 'notes' | 'short';
  file_name: string;
  storage_path: string;
  created_at: string;
};

type Profile = {
  id: string;
  full_name: string;
  role: 'student' | 'admin';
};

const subjects: Subject[] = [
  { id: 'general-aptitude', name: 'General Aptitude', description: 'Quantitative, verbal and reasoning skills', icon: '🧠' },
  { id: 'engineering-mathematics', name: 'Engineering Mathematics', description: 'Linear algebra, calculus and probability', icon: '∑' },
  { id: 'network-theory', name: 'Network Theory', description: 'Electrical networks and circuit analysis', icon: '⌁' },
  { id: 'signals-and-systems', name: 'Signals and Systems', description: 'Signal analysis and system properties', icon: '〰' },
  { id: 'edc', name: 'Electronic Devices and Circuits (EDC)', description: 'Semiconductor devices and fundamentals', icon: '◉' },
  { id: 'analog-circuits', name: 'Analog Circuits', description: 'Amplifiers, oscillators and analog design', icon: '∿' },
  { id: 'digital-circuits', name: 'Digital Circuits', description: 'Logic design and digital systems', icon: '▦' },
  { id: 'control-systems', name: 'Control Systems', description: 'Feedback, stability and control design', icon: '◎' },
  { id: 'communications', name: 'Communications', description: 'Analog and digital communication systems', icon: '📡' },
  { id: 'emft', name: 'Electromagnetics (EMFT)', description: 'Fields, waves and electromagnetic theory', icon: '⚡' },
  { id: 'verilog', name: 'Verilog', description: 'RTL design and hardware description', icon: '⌘' }
];

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);

  const [view, setView] = useState<'home' | 'auth' | 'admin' | 'pdf'>('home');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [selected, setSelected] = useState<Subject | null>(null);
  const [activePdf, setActivePdf] = useState<Material | null>(null);

  const [pdfUrl, setPdfUrl] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const [mobileNav, setMobileNav] = useState(false);
  const [uploadSubject, setUploadSubject] = useState(subjects[0].id);
  const [uploadKind, setUploadKind] = useState<'notes' | 'short'>('notes');
  const [file, setFile] = useState<File | null>(null);

  const isAdmin = profile?.role === 'admin';

  useEffect(() => {
    if (!configured) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession);

      if (event === 'SIGNED_IN') {
        setView('home');
        setSelected(null);
        setMessage('');
        setMobileNav(false);
      }

      if (event === 'SIGNED_OUT') {
        setView('home');
        setSelected(null);
        setProfile(null);
        setPdfUrl('');
        setActivePdf(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const getProfile = async () => {
      if (!session?.user) {
        setProfile(null);
        return;
      }

      const { data } = await supabase
        .from('profiles')
        .select('id,full_name,role')
        .eq('id', session.user.id)
        .maybeSingle();

      setProfile(data as Profile | null);
    };

    getProfile();
  }, [session]);

  const loadMaterials = async () => {
    if (!configured || !session) return;

    const { data, error } = await supabase
      .from('materials')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setMaterials((data || []) as Material[]);
    }
  };

  useEffect(() => {
    loadMaterials();
  }, [session]);

  const filtered = useMemo(() => {
    return subjects.filter(s =>
      (s.name + ' ' + s.description)
        .toLowerCase()
        .includes(query.toLowerCase())
    );
  }, [query]);

  const materialFor = (sid: string, kind: 'notes' | 'short') => {
    return materials.find(
      m => m.subject_id === sid && m.kind === kind
    );
  };

  const goHome = () => {
    setView('home');
    setSelected(null);
    setMessage('');
    setMobileNav(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSubject = (subject: Subject) => {
    setSelected(subject);
    setView('home');
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openPdf = async (material: Material) => {
    setBusy(true);
    setMessage('');

    const { data, error } = await supabase.storage
      .from('study-pdfs')
      .createSignedUrl(material.storage_path, 120, {
        download: false
      });

    setBusy(false);

    if (error) {
      setMessage('Unable to open this PDF. Please check your access or try again.');
      return;
    }

    setActivePdf(material);
    setPdfUrl(data.signedUrl);
    setView('pdf');
  };

  const beginMaterial = async (
    subject: Subject,
    kind: 'notes' | 'short'
  ) => {
    const material = materialFor(subject.id, kind);

    if (!material) {
      setMessage('Study material coming soon. The administrator has not uploaded this PDF yet.');
      return;
    }

    if (!session) {
      setAuthMode('login');
      setView('auth');
      setMessage('Please log in or create an account to view this PDF.');
      return;
    }

    await openPdf(material);
  };

  const closePdf = () => {
    setView('home');
    setPdfUrl('');
    setActivePdf(null);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    goHome();
  };

  const submitAuth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!configured) {
      setMessage('Connect Supabase first. Follow the SETUP.md instructions.');
      return;
    }

    setBusy(true);
    setMessage('');

    const fd = new FormData(e.currentTarget);
    const email = String(fd.get('email')).trim().toLowerCase();
    const password = String(fd.get('password'));

    let error: any;

    if (authMode === 'register') {
      const name = String(fd.get('name')).trim();
      const phone = String(fd.get('phone')).trim();
      const confirm = String(fd.get('confirm'));

      if (password !== confirm) {
        setMessage('Passwords do not match.');
        setBusy(false);
        return;
      }

      const result = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
            phone
          }
        }
      });

      error = result.error;

      if (!error && result.data.session) {
        setMessage('Account created successfully.');
        setView('home');
        setSelected(null);
      } else if (!error) {
        setMessage('Account created. Please log in to continue.');
        setAuthMode('login');
      }
    } else {
      const result = await supabase.auth.signInWithPassword({
        email,
        password
      });

      error = result.error;

      if (!error) {
        setMessage('');
        setView('home');
        setSelected(null);
        setMobileNav(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    setBusy(false);

    if (error) {
      setMessage(error.message);
    }
  };

  const uploadPdf = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!file || !isAdmin) return;

    if (file.type !== 'application/pdf') {
      setMessage('Please choose a PDF file.');
      return;
    }

    setBusy(true);

    const existing = materialFor(uploadSubject, uploadKind);

    const path = `${uploadSubject}/${uploadKind}-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

    const uploadResult = await supabase.storage
      .from('study-pdfs')
      .upload(path, file, {
        contentType: 'application/pdf',
        upsert: false
      });

    if (uploadResult.error) {
      setMessage(uploadResult.error.message);
      setBusy(false);
      return;
    }

    const { error } = await supabase
      .from('materials')
      .upsert(
        {
          subject_id: uploadSubject,
          kind: uploadKind,
          file_name: file.name,
          storage_path: path
        },
        { onConflict: 'subject_id,kind' }
      );

    if (error) {
      await supabase.storage.from('study-pdfs').remove([path]);
      setMessage(error.message);
    } else {
      if (existing) {
        await supabase.storage
          .from('study-pdfs')
          .remove([existing.storage_path]);
      }

      setMessage('PDF uploaded successfully.');
      setFile(null);
      await loadMaterials();
    }

    setBusy(false);
  };

  const deleteMaterial = async (material: Material) => {
    if (!isAdmin) return;

    if (!confirm(`Delete ${material.file_name}?`)) return;

    const { error } = await supabase
      .from('materials')
      .delete()
      .eq('id', material.id);

    if (error) {
      setMessage(error.message);
      return;
    }

    await supabase.storage
      .from('study-pdfs')
      .remove([material.storage_path]);

    setMessage('Material deleted.');
    await loadMaterials();
  };

  return (
    <div className="app">
      {/* HEADER */}
      <header className="topbar">
        <a className="brand" onClick={goHome}>
          <span className="brandmark">
            <CircuitBoard size={23} />
          </span>
          <span>
            <strong style={{ fontWeight: 800 }}>
              Vikas ECE Nexus
            </strong>
            <small>Learn. Explore. Engineer.</small>
          </span>
        </a>

        <button
          className="mobile-toggle"
          onClick={() => setMobileNav(!mobileNav)}
        >
          {mobileNav ? <X /> : <Menu />}
        </button>

        <nav className={mobileNav ? 'nav open' : 'nav'}>
          <a onClick={goHome}>Home</a>

          <a
            onClick={() => {
              goHome();
              setTimeout(() => {
                document.getElementById('subjects')?.scrollIntoView({
                  behavior: 'smooth'
                });
              }, 100);
            }}
          >
            Subjects
          </a>

          <a
            onClick={() => {
              goHome();
              setTimeout(() => {
                document.getElementById('about')?.scrollIntoView({
                  behavior: 'smooth'
                });
              }, 100);
            }}
          >
            About Me
          </a>

          {isAdmin && (
            <a
              onClick={() => {
                setView('admin');
                setSelected(null);
                setMobileNav(false);
              }}
            >
              Admin Dashboard
            </a>
          )}
        </nav>

        <div className="top-actions">
          {session ? (
            <>
              <span className="user-chip">
                {profile?.full_name || session.user.email}
              </span>
              <button className="btn outline small" onClick={signOut}>
                <LogOut size={15} /> Logout
              </button>
            </>
          ) : (
            <button
              className="btn primary small"
              onClick={() => {
                setAuthMode('login');
                setView('auth');
                setMessage('');
              }}
            >
              <LogIn size={15} /> Login
            </button>
          )}
        </div>
      </header>

      <main>
        {/* HOME PAGE */}
        {view === 'home' && !selected && (
          <>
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

            {/* ALL SUBJECTS */}
            <section className="section" id="subjects">
              <div className="section-head">
                <div>
                  <span className="eyebrow">EXPLORE THE LIBRARY</span>
                  <h2>Find your subject</h2>
                  <p>
                    Choose a subject to access detailed notes and quick
                    revision PDFs.
                  </p>
                </div>

                <div className="searchbox">
                  <Search size={18} />
                  <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Search subjects..."
                  />
                </div>
              </div>

              <div className="subject-grid">
                {filtered.map((subject, i) => (
                  <article
                    className="subject-card"
                    key={subject.id}
                    onClick={() => openSubject(subject)}
                  >
                    <div className="subject-top">
                      <span className="subject-icon">{subject.icon}</span>
                      <span className="subject-number">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <h3>{subject.name}</h3>
                    <p>{subject.description}</p>

                    <button
                      className="card-link"
                      onClick={e => {
                        e.stopPropagation();
                        openSubject(subject);
                      }}
                    >
                      View materials <ChevronRight size={16} />
                    </button>
                  </article>
                ))}
              </div>

              {filtered.length === 0 && (
                <div className="empty">
                  No subjects match your search.
                </div>
              )}
            </section>

            {/* ABOUT ME */}
            <section
              className="about"
              id="about"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '36px',
                flexWrap: 'wrap',
                padding: '48px 24px',
                margin: '40px auto',
                maxWidth: '1100px'
              }}
            >
              <div style={{ flex: '0 0 190px', textAlign: 'center' }}>
                <img
                  src="/vikas.jpeg"
                  alt="Pitla Vikas"
                  style={{
                    width: '180px',
                    height: '180px',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    objectPosition: 'center',
                    transform: 'scale(0.85)',
                    border: '4px solid #dbeafe',
                    display: 'block',
                    margin: '0 auto'
                  }}
                />
              </div>

              <div style={{ flex: '1 1 400px' }}>
                <h2>About Me</h2>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '3px',
                    marginTop: '10px',
                    color: 'inherit'
                  }}
                >
                  <h3 style={{ margin: 0, color: 'inherit' }}>
                    Pitla Vikas
                  </h3>

                  <p style={{ margin: 0, color: 'inherit' }}>
                    ECE Student | NIT Warangal
                  </p>

                  <a
                    href="mailto:vikaspitla2003@gmail.com"
                    style={{
                      color: 'inherit',
                      textDecoration: 'none',
                      margin: 0
                    }}
                  >
                    vikaspitla2003@gmail.com
                  </a>
                </div>

                <p style={{ marginTop: '18px', lineHeight: '1.8' }}>
                  Welcome to Vikas ECE Nexus! I created this platform
                  to help Electronics and Communication Engineering
                  students access organized subject notes, short
                  notes and useful learning resources in one place.
                  My goal is to make learning easier, support quick
                  revision and encourage students to explore
                  engineering concepts.
                </p>
              </div>
            </section>
          </>
        )}

        {/* SELECTED SUBJECT MATERIALS */}
        {view === 'home' && selected && (
          <section className="materials-panel">
            <button className="btn outline" onClick={goHome}>
              <ArrowLeft size={17} /> Back to all subjects
            </button>

            <div className="panel-title">
              <div>
                <span className="eyebrow">SUBJECT MATERIALS</span>
                <h2>{selected.name}</h2>
              </div>
            </div>

            <p className="muted">
              Choose the type of study material you want to read.
            </p>

            <div className="material-options">
              {(['notes', 'short'] as const).map(kind => {
                const material = materialFor(selected.id, kind);

                return (
                  <div className="material-option" key={kind}>
                    <div className="material-icon">
                      <BookMarked />
                    </div>

                    <div className="material-info">
                      <h3>
                        {kind === 'notes' ? 'Subject Notes' : 'Short Notes'}
                      </h3>

                      <p>
                        {material
                          ? material.file_name
                          : 'Study material coming soon'}
                      </p>
                    </div>

                    <button
                      className="btn primary"
                      disabled={!material || busy}
                      onClick={() => beginMaterial(selected, kind)}
                    >
                      {material ? 'Read Notes' : 'Coming soon'}
                      <ChevronRight size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* LOGIN AND REGISTRATION */}
        {view === 'auth' && (
          <section className="auth-wrap">
            <div className="auth-aside">
              <span className="eyebrow">WELCOME TO VIKAS ECE NEXUS</span>
              <h2>Your next concept<br />starts here.</h2>
              <p>
                Sign in to access subject notes and revision materials
                curated for ECE students.
              </p>

              <div className="auth-graphic">
                <BookOpen size={65} />
                <span>Learn. Explore. Engineer.</span>
              </div>
            </div>

            <div className="auth-card">
              <div className="auth-tabs">
                <button
                  className={authMode === 'login' ? 'active' : ''}
                  onClick={() => {
                    setAuthMode('login');
                    setMessage('');
                  }}
                >
                  Login
                </button>

                <button
                  className={authMode === 'register' ? 'active' : ''}
                  onClick={() => {
                    setAuthMode('register');
                    setMessage('');
                  }}
                >
                  Create account
                </button>
              </div>

              <h2>
                {authMode === 'login' ? 'Welcome back' : 'Create your account'}
              </h2>

              <p className="muted">
                {authMode === 'login'
                  ? 'Enter your details to continue.'
                  : 'Join the Vikas ECE Nexus community.'}
              </p>

              <form onSubmit={submitAuth}>
                {authMode === 'register' && (
                  <>
                    <label>
                      Full name
                      <input
                        name="name"
                        required
                        placeholder="Your full name"
                      />
                    </label>

                    <label>
                      Phone number
                      <input
                        name="phone"
                        type="tel"
                        required
                        pattern="[0-9+() -]{8,16}"
                        placeholder="Your phone number"
                      />
                    </label>
                  </>
                )}

                <label>
                  Gmail address
                  <input
                    name="email"
                    type="email"
                    required
                    placeholder="you@gmail.com"
                  />
                </label>

                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={8}
                    placeholder="At least 8 characters"
                  />
                </label>

                {authMode === 'register' && (
                  <label>
                    Confirm password
                    <input
                      name="confirm"
                      type="password"
                      required
                      minLength={8}
                      placeholder="Re-enter password"
                    />
                  </label>
                )}

                <button className="btn primary full" disabled={busy}>
                  {busy
                    ? 'Please wait...'
                    : authMode === 'login'
                      ? 'Login to continue'
                      : 'Register account'}
                </button>
              </form>

              {authMode === 'login' && (
                <button
                  className="text-button"
                  onClick={async () => {
                    const email = prompt('Enter your registered email address');

                    if (email) {
                      const { error } =
                        await supabase.auth.resetPasswordForEmail(email);

                      setMessage(
                        error
                          ? error.message
                          : 'Password reset email requested. Check your inbox.'
                      );
                    }
                  }}
                >
                  Forgot password?
                </button>
              )}

              <p className="switch-auth">
                {authMode === 'login'
                  ? 'New here?'
                  : 'Already have an account?'}

                <button
                  onClick={() => {
                    setAuthMode(authMode === 'login' ? 'register' : 'login');
                    setMessage('');
                  }}
                >
                  {authMode === 'login' ? 'Create an account' : 'Login'}
                </button>
              </p>
            </div>
          </section>
        )}

        {/* ADMIN DASHBOARD */}
        {view === 'admin' && (
          <section className="admin-page">
            <div className="section-head">
              <div>
                <span className="eyebrow">CONTENT MANAGEMENT</span>
                <h2>Admin Dashboard</h2>
                <p>Upload and manage the PDFs available to students.</p>
              </div>

              <span className="admin-badge">
                <ShieldCheck size={16} /> Administrator
              </span>
            </div>

            {!isAdmin ? (
              <div className="notice error">
                This account does not have administrator permissions.
              </div>
            ) : (
              <>
                <div className="admin-grid">
                  <div className="admin-card">
                    <h3><Upload /> Upload or replace PDF</h3>

                    <p className="muted">
                      Choose a subject and material type. Uploading an
                      existing type replaces its current PDF.
                    </p>

                    <form onSubmit={uploadPdf}>
                      <label>
                        Subject
                        <select
                          value={uploadSubject}
                          onChange={e => setUploadSubject(e.target.value)}
                        >
                          {subjects.map(s => (
                            <option value={s.id} key={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        Material type
                        <select
                          value={uploadKind}
                          onChange={e => setUploadKind(e.target.value as any)}
                        >
                          <option value="notes">Subject Notes</option>
                          <option value="short">Short Notes</option>
                        </select>
                      </label>

                      <label className="file-label">
                        PDF file
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          onChange={e => setFile(e.target.files?.[0] || null)}
                          required
                        />
                        <small>
                          {file ? file.name : 'Select a PDF from your device'}
                        </small>
                      </label>

                      <button
                        className="btn primary full"
                        disabled={busy || !file}
                      >
                        {busy ? 'Uploading...' : 'Upload PDF'}
                      </button>
                    </form>
                  </div>

                  <div className="admin-card">
                    <h3><FileText /> Library overview</h3>

                    <div className="overview-number">
                      {materials.length}
                      <span>uploaded materials</span>
                    </div>

                    <p className="muted">
                      Materials are stored privately. Students need an
                      authenticated account to view them.
                    </p>

                    <div className="overview-number">
                      {subjects.length}
                      <span>available subjects</span>
                    </div>
                  </div>
                </div>

                <div className="admin-card library">
                  <h3>Uploaded materials</h3>

                  {materials.length === 0 ? (
                    <p className="muted">No PDFs uploaded yet.</p>
                  ) : (
                    materials.map(m => (
                      <div className="library-row" key={m.id}>
                        <FileText />

                        <div>
                          <b>
                            {subjects.find(s => s.id === m.subject_id)?.name || m.subject_id}
                          </b>

                          <small>
                            {m.kind === 'notes' ? 'Subject Notes' : 'Short Notes'}
                            {' · '}{m.file_name}
                          </small>
                        </div>

                        <button
                          className="icon-btn danger"
                          title="Delete PDF"
                          onClick={() => deleteMaterial(m)}
                        >
                          <Trash2 />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* PDF VIEWER */}
        {view === 'pdf' && (
          <section className="pdf-page">
            <div className="pdf-head">
              <div>
                <span className="eyebrow">STUDY MATERIAL VIEWER</span>
                <h2>{activePdf?.file_name}</h2>
                <p className="muted">
                  Read your study material directly on this website.
                </p>
              </div>

              <button className="btn outline" onClick={closePdf}>
                Close viewer
              </button>
            </div>

            <div className="pdf-frame">
              {pdfUrl ? (
                <iframe
                  title="Study material PDF"
                  src={`${pdfUrl}#toolbar=0&navpanes=0&scrollbar=1`}
                  width="100%"
                  height="100%"
                  style={{ border: 'none' }}
                />
              ) : (
                <div className="empty">Preparing PDF...</div>
              )}
            </div>

            <p className="fineprint">
              <LockKeyhole size={14} />
              PDF access is protected. Download controls are hidden where
              supported by the browser. Screenshots and screen recording
              cannot be completely prevented.
            </p>
          </section>
        )}

        {message && (
          <div className="toast" role="status">
            {message}
            <button onClick={() => setMessage('')}>
              <X size={15} />
            </button>
          </div>
        )}

        {!configured && (
          <div className="setup-banner">
            <b>Setup required:</b> Add your Supabase project URL and publishable
            key to <code>.env</code>, then run the SQL in
            <code>supabase/schema.sql</code>. See <code>SETUP.md</code>.
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer>
        <div className="footer-brand">
          <CircuitBoard />
          <b>Vikas ECE Nexus</b>
        </div>

        <span>Learn. Explore. Engineer.</span>

        <small>© {new Date().getFullYear()} Vikas ECE Nexus</small>
      </footer>
    </div>
  );
}
