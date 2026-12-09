import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { supabase, configured } from './supabase';
import {
  BookOpen, Search, LogIn, LogOut, Upload, Trash2, FileText,
  Menu, X, ShieldCheck, ChevronRight, LockKeyhole,
  BookMarked, CircuitBoard, ArrowLeft, Plus, Pencil
} from 'lucide-react';

type Subject = {
  id: string;
  name: string;
  description: string;
  icon: string;
};

type MaterialSection = {
  id: string;
  subject_id: string;
  name: string;
  created_at: string;
};

type Material = {
  id: string;
  subject_id: string;
  section_id: string;
  file_name: string;
  storage_path: string;
  created_at: string;
};

type Profile = {
  id: string;
  full_name: string;
  role: 'student' | 'admin';
};

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sections, setSections] = useState<MaterialSection[]>([]);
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
  const [uploadSubject, setUploadSubject] = useState('');
  const [uploadSection, setUploadSection] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const isAdmin = profile?.role === 'admin';

  // Authentication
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
        setMaterials([]);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Load user profile
  useEffect(() => {
    const getProfile = async () => {
      if (!session?.user) {
        setProfile(null);
        return;
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('id,full_name,role')
        .eq('id', session.user.id)
        .maybeSingle();

      if (error) {
        setMessage(error.message);
        return;
      }

      setProfile(data as Profile | null);
    };

    getProfile();
  }, [session]);

  // Load subjects, sections and materials
  const loadData = async () => {
    if (!configured) return;

    const [subjectResult, sectionResult] = await Promise.all([
      supabase.from('subjects').select('*').order('name'),
      supabase.from('material_sections').select('*').order('created_at')
    ]);

    if (subjectResult.error) {
      setMessage(subjectResult.error.message);
      return;
    }

    if (sectionResult.error) {
      setMessage(sectionResult.error.message);
      return;
    }

    const subjectData = (subjectResult.data || []) as Subject[];
    const sectionData = (sectionResult.data || []) as MaterialSection[];

    setSubjects(subjectData);
    setSections(sectionData);

    if (!uploadSubject && subjectData.length > 0) {
      setUploadSubject(subjectData[0].id);
    }

    if (session) {
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        setMessage(error.message);
      } else {
        setMaterials((data || []) as Material[]);
      }
    } else {
      setMaterials([]);
    }
  };

  useEffect(() => {
    loadData();
  }, [session]);

  const filtered = useMemo(() => {
    return subjects.filter(subject =>
      (subject.name + ' ' + subject.description)
        .toLowerCase()
        .includes(query.toLowerCase())
    );
  }, [subjects, query]);

  const sectionsFor = (subjectId: string) =>
    sections.filter(section => section.subject_id === subjectId);

  const materialFor = (sectionId: string) =>
    materials.find(material => material.section_id === sectionId);

  const uploadSections = sectionsFor(uploadSubject);

  useEffect(() => {
    if (
      uploadSections.length > 0 &&
      !uploadSections.some(section => section.id === uploadSection)
    ) {
      setUploadSection(uploadSections[0].id);
    }
  }, [uploadSubject, sections]);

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

  const beginMaterial = async (material: Material | undefined) => {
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

  // Login and registration
  const submitAuth = async (e: FormEvent<HTMLFormElement>) => {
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
      const confirmPassword = String(fd.get('confirm'));

      if (password !== confirmPassword) {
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

    if (error) setMessage(error.message);
  };

  // Generate a safe subject ID
  const makeSubjectId = (name: string) =>
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  // Add a subject
  const addSubject = async () => {
    if (!isAdmin) return;

    const name = prompt('Enter the new subject name:');
    if (!name?.trim()) return;

    const description = prompt('Enter the subject description:') || '';
    const icon = prompt('Enter a subject icon or emoji:', '📘') || '📘';

    let id = makeSubjectId(name);

    if (!id) {
      setMessage('Please enter a valid subject name.');
      return;
    }

    if (subjects.some(subject => subject.id === id)) {
      id = `${id}-${Date.now()}`;
    }

    setBusy(true);

    const { error } = await supabase.from('subjects').insert({
      id,
      name: name.trim(),
      description: description.trim(),
      icon: icon.trim()
    });

    setBusy(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage('Subject added successfully.');
    await loadData();
  };

  // Edit a subject
  const editSubject = async (subject: Subject) => {
    if (!isAdmin) return;

    const name = prompt('Edit subject name:', subject.name);
    if (!name?.trim()) return;

    const description = prompt(
      'Edit subject description:',
      subject.description
    );

    if (description === null) return;

    const icon = prompt('Edit subject icon:', subject.icon);
    if (icon === null) return;

    setBusy(true);

    const { error } = await supabase
      .from('subjects')
      .update({
        name: name.trim(),
        description: description.trim(),
        icon: icon.trim() || '📘'
      })
      .eq('id', subject.id);

    setBusy(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage('Subject updated successfully.');
    await loadData();

    if (selected?.id === subject.id) {
      setSelected({
        ...subject,
        name: name.trim(),
        description: description.trim(),
        icon: icon.trim() || '📘'
      });
    }
  };

  // Delete a subject and its PDFs
  const deleteSubject = async (subject: Subject) => {
    if (!isAdmin) return;

    if (!confirm(
      `Delete "${subject.name}" and all its material sections and PDFs?`
    )) return;

    const relatedMaterials = materials.filter(
      material => material.subject_id === subject.id
    );

    setBusy(true);

    const { error } = await supabase
      .from('subjects')
      .delete()
      .eq('id', subject.id);

    if (error) {
      setMessage(error.message);
      setBusy(false);
      return;
    }

    const paths = relatedMaterials.map(material => material.storage_path);

    if (paths.length > 0) {
      await supabase.storage.from('study-pdfs').remove(paths);
    }

    if (selected?.id === subject.id) setSelected(null);

    setMessage('Subject and its material sections deleted.');
    setBusy(false);
    await loadData();
  };

  // Add a custom material section
  const addSection = async (subject: Subject) => {
    if (!isAdmin) return;

    const name = prompt(
      `Enter a new material section for ${subject.name}:`
    );

    if (!name?.trim()) return;

    setBusy(true);

    const { error } = await supabase
      .from('material_sections')
      .insert({
        subject_id: subject.id,
        name: name.trim()
      });

    setBusy(false);

    if (error) {
      setMessage(
        error.code === '23505'
          ? 'A section with this name already exists for this subject.'
          : error.message
      );
      return;
    }

    setMessage('Material section added successfully.');
    await loadData();
  };

  // Rename a material section
  const renameSection = async (section: MaterialSection) => {
    if (!isAdmin) return;

    const name = prompt('Enter the new section name:', section.name);
    if (!name?.trim()) return;

    setBusy(true);

    const { error } = await supabase
      .from('material_sections')
      .update({ name: name.trim() })
      .eq('id', section.id);

    setBusy(false);

    if (error) {
      setMessage(
        error.code === '23505'
          ? 'A section with this name already exists.'
          : error.message
      );
      return;
    }

    setMessage('Section renamed successfully.');
    await loadData();
  };

  // Delete a section and its PDF
  const deleteSection = async (section: MaterialSection) => {
    if (!isAdmin) return;

    if (!confirm(
      `Delete "${section.name}" and its uploaded PDF, if any?`
    )) return;

    const relatedMaterials = materials.filter(
      material => material.section_id === section.id
    );

    setBusy(true);

    const { error } = await supabase
      .from('material_sections')
      .delete()
      .eq('id', section.id);

    if (error) {
      setMessage(error.message);
      setBusy(false);
      return;
    }

    const paths = relatedMaterials.map(material => material.storage_path);

    if (paths.length > 0) {
      await supabase.storage.from('study-pdfs').remove(paths);
    }

    setMessage('Material section deleted.');
    setBusy(false);
    await loadData();
  };

  // Upload or replace a PDF in a section
  const uploadPdfToSection = async (
    section: MaterialSection,
    selectedFile: File
  ) => {
    if (!isAdmin) return;

    if (selectedFile.type !== 'application/pdf') {
      setMessage('Please choose a PDF file.');
      return;
    }

    setBusy(true);
    setMessage('');

    const existing = materialFor(section.id);

    const safeName = selectedFile.name.replace(
      /[^a-zA-Z0-9._-]/g,
      '_'
    );

    const path =
      `${section.subject_id}/${section.id}/${Date.now()}-${safeName}`;

    const uploadResult = await supabase.storage
      .from('study-pdfs')
      .upload(path, selectedFile, {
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
          subject_id: section.subject_id,
          section_id: section.id,
          file_name: selectedFile.name,
          storage_path: path
        },
        { onConflict: 'subject_id,section_id' }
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
      await loadData();
    }

    setBusy(false);
  };

  // Upload from the admin dashboard
  const uploadPdf = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!file || !isAdmin) return;

    const section = sections.find(
      item =>
        item.id === uploadSection &&
        item.subject_id === uploadSubject
    );

    if (!section) {
      setMessage('Please select a valid material section.');
      return;
    }

    await uploadPdfToSection(section, file);
    setFile(null);
  };

  // Delete a PDF without deleting its section
  const deleteMaterial = async (material: Material) => {
    if (!isAdmin) return;

    if (!confirm(`Delete ${material.file_name}?`)) return;

    setBusy(true);

    const { error } = await supabase
      .from('materials')
      .delete()
      .eq('id', material.id);

    if (error) {
      setMessage(error.message);
      setBusy(false);
      return;
    }

    await supabase.storage
      .from('study-pdfs')
      .remove([material.storage_path]);

    setMessage('PDF deleted successfully.');
    setBusy(false);
    await loadData();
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
                  <div><b>{subjects.length}</b><span>Subjects</span></div>
                  <div><b>{sections.length}</b><span>Material sections</span></div>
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
                    <b>Study materials</b>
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
                    Choose a subject to access its study materials.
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

        {/* SELECTED SUBJECT AND ITS MATERIAL SECTIONS */}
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

            {isAdmin && (
              <div style={{ margin: '18px 0' }}>
                <button
                  className="btn primary"
                  onClick={() => addSection(selected)}
                  disabled={busy}
                >
                  <Plus size={17} /> Add material section
                </button>
              </div>
            )}

            <div className="material-options">
              {sectionsFor(selected.id).map(section => {
                const material = materialFor(section.id);

                return (
                  <div className="material-option" key={section.id}>
                    <div className="material-icon">
                      <BookMarked />
                    </div>

                    <div className="material-info">
                      <h3>{section.name}</h3>

                      <p>
                        {material
                          ? material.file_name
                          : 'Study material coming soon'}
                      </p>
                    </div>

                    {!isAdmin && (
                      <button
                        className="btn primary"
                        disabled={!material || busy}
                        onClick={() => beginMaterial(material)}
                      >
                        {material ? 'Read PDF' : 'Coming soon'}
                        <ChevronRight size={16} />
                      </button>
                    )}

                    {isAdmin && (
                      <div
                        style={{
                          display: 'flex',
                          gap: '8px',
                          flexWrap: 'wrap',
                          alignItems: 'center'
                        }}
                      >
                        {material && (
                          <button
                            className="btn primary small"
                            onClick={() => beginMaterial(material)}
                          >
                            Read PDF
                          </button>
                        )}

                        <label className="btn outline small">
                          <Upload size={15} />
                          {material ? 'Replace PDF' : 'Upload PDF'}
                          <input
                            type="file"
                            accept="application/pdf,.pdf"
                            hidden
                            disabled={busy}
                            onChange={e => {
                              const selectedFile = e.target.files?.[0];
                              if (selectedFile) {
                                uploadPdfToSection(section, selectedFile);
                              }
                              e.target.value = '';
                            }}
                          />
                        </label>

                        {material && (
                          <button
                            className="icon-btn danger"
                            title="Delete PDF"
                            onClick={() => deleteMaterial(material)}
                          >
                            <Trash2 size={17} />
                          </button>
                        )}

                        <button
                          className="icon-btn"
                          title="Rename section"
                          onClick={() => renameSection(section)}
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          className="icon-btn danger"
                          title="Delete section"
                          onClick={() => deleteSection(section)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {sectionsFor(selected.id).length === 0 && (
              <div className="empty">
                {isAdmin
                  ? 'No material sections yet. Click Add material section to create one.'
                  : 'No study material sections are available yet.'}
              </div>
            )}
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
                      <input name="name" required placeholder="Your full name" />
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
                <p>Manage subjects, material sections and PDFs.</p>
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
                {/* SUBJECT MANAGEMENT */}
                <div className="admin-card">
                  <h3><BookOpen /> Manage subjects</h3>

                  <p className="muted">
                    Add new subjects, edit their details or delete subjects.
                  </p>

                  <button
                    className="btn primary"
                    onClick={addSubject}
                    disabled={busy}
                  >
                    <Plus size={17} /> Add new subject
                  </button>

                  <div style={{ marginTop: '18px' }}>
                    {subjects.map(subject => (
                      <div className="library-row" key={subject.id}>
                        <span style={{ fontSize: '24px' }}>
                          {subject.icon}
                        </span>

                        <div>
                          <b>{subject.name}</b>
                          <small>{subject.description}</small>
                        </div>

                        <button
                          className="icon-btn"
                          title="Edit subject"
                          onClick={() => editSubject(subject)}
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          className="icon-btn danger"
                          title="Delete subject"
                          onClick={() => deleteSubject(subject)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* PDF UPLOAD */}
                <div className="admin-grid" style={{ marginTop: '22px' }}>
                  <div className="admin-card">
                    <h3><Upload /> Upload or replace PDF</h3>

                    <p className="muted">
                      Choose a subject, choose one of its material sections,
                      and upload a PDF.
                    </p>

                    <form onSubmit={uploadPdf}>
                      <label>
                        Subject
                        <select
                          value={uploadSubject}
                          onChange={e => {
                            setUploadSubject(e.target.value);
                            setUploadSection('');
                          }}
                          required
                        >
                          {subjects.map(subject => (
                            <option value={subject.id} key={subject.id}>
                              {subject.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        Material section
                        <select
                          value={uploadSection}
                          onChange={e => setUploadSection(e.target.value)}
                          required
                        >
                          {uploadSections.map(section => (
                            <option value={section.id} key={section.id}>
                              {section.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      {uploadSections.length === 0 && (
                        <p className="muted">
                          This subject has no sections. Open the subject and
                          add a material section first.
                        </p>
                      )}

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
                        disabled={busy || !file || !uploadSection}
                      >
                        {busy ? 'Uploading...' : 'Upload PDF'}
                      </button>
                    </form>
                  </div>

                  <div className="admin-card">
                    <h3><FileText /> Library overview</h3>

                    <div className="overview-number">
                      {materials.length}
                      <span>uploaded PDFs</span>
                    </div>

                    <div className="overview-number">
                      {subjects.length}
                      <span>available subjects</span>
                    </div>

                    <div className="overview-number">
                      {sections.length}
                      <span>material sections</span>
                    </div>

                    <p className="muted">
                      PDFs are stored privately in Supabase Storage.
                      Students need an authenticated account to view them.
                    </p>
                  </div>
                </div>

                {/* UPLOADED MATERIALS */}
                <div className="admin-card library" style={{ marginTop: '22px' }}>
                  <h3>Uploaded materials</h3>

                  {materials.length === 0 ? (
                    <p className="muted">No PDFs uploaded yet.</p>
                  ) : (
                    materials.map(material => {
                      const subject = subjects.find(
                        item => item.id === material.subject_id
                      );

                      const section = sections.find(
                        item => item.id === material.section_id
                      );

                      return (
                        <div className="library-row" key={material.id}>
                          <FileText />

                          <div>
                            <b>{subject?.name || material.subject_id}</b>
                            <small>
                              {section?.name || 'Material section'}
                              {' · '}{material.file_name}
                            </small>
                          </div>

                          <button
                            className="icon-btn danger"
                            title="Delete PDF"
                            onClick={() => deleteMaterial(material)}
                          >
                            <Trash2 />
                          </button>
                        </div>
                      );
                    })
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
