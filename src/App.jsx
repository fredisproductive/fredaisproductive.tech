import { useEffect, useRef, useState } from 'react'

const SECTIONS = [
  { id: 'about', label: 'about' },
  { id: 'experience', label: 'experience' },
  { id: 'extracurriculars', label: 'extracurriculars' },
  { id: 'work', label: 'work' },
]

const EXPERIENCE = [
  {
    org: 'td-bank/',
    href: 'https://www.td.com/ca/en/asset-management/funds/solutions/mutual-funds',
    role: 'software engineering intern • may 2026 - present',
    description:
      'Developed a full-stack financial monitoring systems and data pipelines to enhance operational integrity and accelerate issue resolution.',
  },
  {
    org: 'mlh-fellowship/',
    href: 'https://fellowship.mlh.io/',
    role: 'production engineering fellow • june 2026 - sept 2026',
    description:
      'Developed a full-stack financial monitoring systems and data pipelines to enhance operational integrity and accelerate issue resolution.',
  },
  {
    org: 'scotiabank/',
    href: 'https://globalwealth.scotiabank.com/en/home.html',
    role: 'software & product engineering intern • may 2025 - aug 2025',
    description:
      'Developed a full-stack financial monitoring systems and data pipelines to enhance operational integrity and accelerate issue resolution.',
  },
  {
    org: 'scotiabank/',
    href: 'https://www.scotiabank.com/',
    role: 'software development intern • may 2024 - aug 2024',
    description:
      'Engineered scalable automation software and secure, internationalized platforms to drive product expansion and system reliability.',
  },
  {
    org: 'uw-sirrl-lab/',
    href: 'https://uwaterloo.ca/social-intelligent-robotics-research-lab/',
    role: 'research lab assistant • may 2022 - aug 2022',
    description:
      'Built human-robot interaction software for social robotics platforms, focusing on algorithmic optimization and intelligent systems research.',
  },
]

const EXTRACURRICULARS = [
  {
    org: 'mlh/',
    href: 'https://mlh.io/',
    role: 'hackathon coach • sept 2026 - present',
    description:
      'Developed a full-stack financial monitoring systems and data pipelines to enhance operational integrity and accelerate issue resolution.',
  },
  {
    org: 'ivey-scotiabank-digital-banking-lab/',
    href: 'https://www.ivey.uwo.ca/',
    role: 'technical research assistant • jan 2026 - present',
    description:
      'Organizing Canada’s largest all-women, non-binary hackathon under the Women+ In Technology Society (WITS+) at Western bubble 🚀',
  },
  {
    org: 'shehacks-10/',
    href: 'https://www.shehacks.ca/',
    role: 'co-chair • jan 2025 - mar 2026',
    extra: 'prev: shehacks+9 director, sponsorship director',
    description:
      'Organizing Canada’s largest all-women, non-binary hackathon under the Women+ In Technology Society (WITS+) at Western bubble 🚀.',
  },
  {
    org: 'hack-western-12/',
    href: 'https://www.hackwestern.com/',
    role: 'sponsorships lead • mar 2025 - jan 2026',
    description:
      'Organizing corporate relations for one of Canada’s largest student-run hackathons at Western 🐴.',
  },
]

const WORK = [
  {
    org: 'roam/',
    href: 'https://github.com/fredisproductive/roam',
    role: 'hackathon coach • sept 2026 - present',
    description:
      'Developed a full-stack financial monitoring systems and data pipelines to enhance operational integrity and accelerate issue resolution.',
  },
  {
    org: 'hack-western-12/',
    href: 'https://www.hackwestern.com/',
    role: 'sponsorships lead • mar 2025 - jan 2026',
    description:
      'Organizing corporate relations for one of Canada’s largest student-run hackathons at Western 🐴.',
  },
]

function TreeEntry({ item, isLast, darkMode }) {
  const [open, setOpen] = useState(true)
  const ink = darkMode ? 'text-[#E7E7E7]' : 'text-[#3a3838]'

  return (
    <article className={`tree-entry ${isLast ? 'is-last' : ''} ${ink}`}>
      <div className="tree-rail" aria-hidden="true">
        <span className="tree-branch-root">{isLast ? '└─>' : '├─>'}</span>
        {open && (
          <>
            <span className="tree-stem">│</span>
            <span className="tree-stem">│</span>
            <span className="tree-stem tree-stem-grow">│</span>
          </>
        )}
      </div>
      <div className="tree-body">
        <button
          type="button"
          className="tree-org"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          {item.href ? (
            <a
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => event.stopPropagation()}
            >
              {item.org}
            </a>
          ) : (
            item.org
          )}
          <span className="tree-plus"> +</span>
        </button>
        {open && (
          <>
            <p className="tree-role">
              <span className="tree-glyph" aria-hidden="true">├──</span>
              <span>
                {item.role}
                {item.extra ? <span className="tree-extra"> {item.extra}</span> : null}
              </span>
            </p>
            <p className="tree-desc">
              <span className="tree-glyph" aria-hidden="true">└──</span>
              <span>{item.description}</span>
            </p>
          </>
        )}
      </div>
    </article>
  )
}

function App() {
  const [darkMode, setDarkMode] = useState(false)
  const [activeSection, setActiveSection] = useState('about')
  const [showMenu, setShowMenu] = useState(false)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const [scrollProgress, setScrollProgress] = useState(0)
  const hoverTimeoutRef = useRef(null)
  const lineRef = useRef(null)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
  }, [darkMode])

  useEffect(() => {
    const updateActiveSection = () => {
      const marker = window.scrollY + window.innerHeight * 0.35
      let current = SECTIONS[0].id

      for (const section of SECTIONS) {
        const element = document.getElementById(section.id)
        if (element && element.offsetTop <= marker) {
          current = section.id
        }
      }

      setActiveSection(current)

      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      setScrollProgress(maxScroll > 0 ? Math.min(Math.max(window.scrollY / maxScroll, 0), 1) : 0)
    }

    updateActiveSection()
    window.addEventListener('scroll', updateActiveSection, { passive: true })
    window.addEventListener('resize', updateActiveSection)
    return () => {
      window.removeEventListener('scroll', updateActiveSection)
      window.removeEventListener('resize', updateActiveSection)
    }
  }, [])

  const openMenu = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current)
    }
    setShowMenu(true)
  }

  const closeMenuSoon = () => {
    hoverTimeoutRef.current = setTimeout(() => {
      setShowMenu(false)
    }, 220)
  }

  const scrollToSection = (id) => {
    const element = document.getElementById(id)
    if (!element) return
    const top = id === 'about' ? 0 : Math.max(0, element.offsetTop - 48)
    window.scrollTo({ top, behavior: 'smooth' })
    setActiveSection(id)
    setShowMobileMenu(false)
  }

  const ink = darkMode ? 'text-[#E7E7E7]' : 'text-[#3a3838]'
  const lineColor = darkMode ? 'bg-[#E7E7E7]' : 'bg-[#191717]'

  return (
    <div className={`site-shell ${darkMode ? 'dark' : ''}`}>
      <div className={`top-border ${lineColor}`} />

      <button
        type="button"
        className="theme-toggle"
        onClick={() => setDarkMode((value) => !value)}
        aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        <span className={`theme-toggle-track ${darkMode ? 'is-dark' : ''}`} />
        <span className={`theme-toggle-label ${darkMode ? 'is-dark' : ''}`}>
          {darkMode ? 'light mode ☼' : 'dark mode ⏾'}
        </span>
      </button>

      <div className="mobile-nav md:hidden">
        <button
          type="button"
          className={`mobile-nav-button ${darkMode ? 'is-dark' : ''}`}
          onClick={() => setShowMobileMenu((value) => !value)}
          aria-expanded={showMobileMenu}
          aria-label="Open section menu"
        >
          {showMobileMenu ? '✕' : '☰'}
        </button>
        {showMobileMenu && (
          <div className={`mobile-nav-panel ${darkMode ? 'is-dark' : ''}`}>
            {SECTIONS.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => scrollToSection(section.id)}
                className={activeSection === section.id ? 'is-active' : ''}
              >
                {section.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <img
        className="hero-overlay"
        src="/assets/hero-overlay.png"
        alt=""
        width="1443"
        height="1042"
      />

      <div
        ref={lineRef}
        className="left-nav hidden md:block"
        onMouseEnter={openMenu}
        onMouseLeave={closeMenuSoon}
      >
        <div className={`left-nav-line ${lineColor}`} />
        <div
          className={`left-nav-progress ${ink}`}
          style={{ top: `${scrollProgress * 100}%` }}
        >
          {darkMode ? '☆' : '☼'}
        </div>

        {showMenu && (
          <nav className="left-nav-menu" aria-label="Section menu">
            {SECTIONS.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => scrollToSection(section.id)}
                className={`${ink} ${activeSection === section.id ? 'is-active' : ''}`}
              >
                {section.label}
              </button>
            ))}
          </nav>
        )}
      </div>

      <main className="page-content">
        <section id="about" className="about-section">
          <h1 className={`intro-heading ${ink}`}>
            <span>hello, i’m </span>
            <strong>freda!</strong>
          </h1>

          <div className={`bio ${darkMode ? 'is-dark' : ''}`}>
            <p className="bio-lead">
              I build <strong>software</strong> with the <strong>people</strong> using it in mind.
            </p>
            <p>
              I study <strong>Software Engineering</strong> and <strong>Business</strong> at the{' '}
              <a href="https://www.uwo.ca/" target="_blank" rel="noopener noreferrer">
                University of Western Ontario
              </a>
              , working across <u>engineering</u>, <u>design</u> & <u>product</u>.
            </p>
            <p>
              I’m passionate about the expressive, <strong>human side of tech</strong>, especially where{' '}
              <strong>design</strong>, <strong>AI</strong> and <strong>computer systems</strong> meet. I care about{' '}
              <strong>how something works</strong> under the hood, <strong>how it feels to use</strong> and{' '}
              <strong>who gets to build it</strong>.
            </p>
            <p>
              In my free time, I’m <strong>organizing chaotic nerd meetups</strong> (
              <u>hackathons</u>), cooking + baking, listening to music or finding my next learning fixation.
            </p>
            <p>
              Currently: developing my <strong>design craft</strong>, brainstorming new projects and recovering from long work commutes :)
            </p>
          </div>

          <div className="socials">
            <a
              href="https://www.linkedin.com/in/freda-z-984442210/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
              className="social-linkedin"
            >
              <img src="/assets/linkedin.svg" alt="" width="105" height="105" />
            </a>
            <a
              href="https://github.com/fredisproductive"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
              className="social-github"
            >
              <img src="/assets/github.svg" alt="" width="110" height="110" />
            </a>
          </div>
        </section>

        <section id="experience" className="listing-section">
          <p className={`section-spark ${ink}`} aria-hidden="true">₊˚⊹☆</p>
          <h2 className={`section-heading ${ink}`}>~/experience</h2>
          <div className="tree-list">
            {EXPERIENCE.map((item, index) => (
              <TreeEntry
                key={`${item.org}-${item.role}`}
                item={item}
                isLast={index === EXPERIENCE.length - 1}
                darkMode={darkMode}
              />
            ))}
          </div>
        </section>

        <section id="extracurriculars" className="listing-section">
          <p className={`section-spark ${ink}`} aria-hidden="true">₊˚⊹☆</p>
          <h2 className={`section-heading ${ink}`}>~/extracurriculars</h2>
          <p className={`section-intro ${ink}`}>
            ## also known as what i pour my heart, soul, blood, sweat, and tears into in my spare time.
          </p>
          <div className="tree-list">
            {EXTRACURRICULARS.map((item, index) => (
              <TreeEntry
                key={`${item.org}-${item.role}`}
                item={item}
                isLast={index === EXTRACURRICULARS.length - 1}
                darkMode={darkMode}
              />
            ))}
          </div>
        </section>

        <section id="work" className="listing-section">
          <p className={`section-spark ${ink}`} aria-hidden="true">₊˚⊹☆</p>
          <h2 className={`section-heading ${ink}`}>~/work</h2>
          <p className={`section-intro ${ink}`}>
            ## under construction! building more projects and actual case studies to add :)
          </p>
          <div className="tree-list">
            {WORK.map((item, index) => (
              <TreeEntry
                key={`${item.org}-${item.role}`}
                item={item}
                isLast={index === WORK.length - 1}
                darkMode={darkMode}
              />
            ))}
          </div>
        </section>
      </main>

      <footer className="fixed left-0 right-0 text-center py-[10px] z-20 px-4" style={{ bottom: '10px' }}>
        {/* <p className={`font-['PT_Serif'] font-light italic text-[11px] mb-[5px] ${darkMode ? 'text-[#E7E7E7]' : 'text-[#191717]'}`}>
          <span className="font-bold italic">© 2025 freda zhao </span>
        </p> */}
        <p className={`font-['Manrope'] font-light text-[10px] md:text-[11px] ${darkMode ? 'text-[#E7E7E7]' : 'text-[#191717]'}`}>
          <span>designed & coded with </span>
          <span className="font-extrabold">♡</span>
          <span> |  last updated: </span>
          <span className="font italic">04/17/26</span>
        </p>
      </footer>
    </div>
  )
}

export default App
