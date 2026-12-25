import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import HeroPainting from './HeroPainting'

const SECTIONS = [
  { id: 'about', label: 'about' },
  { id: 'experience', label: 'experience' },
  { id: 'extracurriculars', label: 'extracurriculars' },
  { id: 'work', label: 'work' },
]

const LINE_TOP = 73
const LINE_BOTTOM_GAP = 50

const EXPERIENCE = [
  {
    org: 'td-bank/',
    href: 'https://www.td.com/ca/en/asset-management/funds/solutions/mutual-funds',
    role: 'software engineering intern • may 2026 - present',
    description:
      'Rebuilt a client appointment booking application in React on Azure-hosted microservices and GraphQL APIs, improved accessibility compliance from 40% to 85%, and collaborated with the Layer6 Trustworthy AI lab on LLM evaluation frameworks — all while remediating critical security flaws to deliver faster, more inclusive, and responsible banking experiences.',
  },
  {
    org: 'mlh-fellowship/',
    href: 'https://fellowship.mlh.io/',
    role: 'production engineering fellow • june 2026 - sept 2026',
    description:
      'Built real-time observability dashboards with Prometheus/Grafana to reduce mean time-to-detect by 40%, provisioned and secured a Linux server with Docker Compose and Bash automation to cut manual deployment cycles by 60%, and enforced 85%+ test coverage in CI/CD pipelines with GitHub Actions.',
  },
  {
    org: 'scotiabank/',
    href: 'https://globalwealth.scotiabank.com/en/home.html',
    role: 'software & product engineering intern • may 2025 - aug 2025',
    description:
      'Developed a full-stack financial monitoring systems and data pipelines to enhance operational integrity and accelerate issue resolution.',
  },
  {
    org: 'mantech-inc/',
    href: 'https://mantech-inc.com/',
    role: 'software development intern • may 2024 - aug 2024',
    description:
      'Hardened authentication security with cryptographic salting and hashing to eliminate 85% of identified vulnerabilities, engineered a C# queue-based task scheduler to scale lab automation by 40% across 100+ daily experiments, and integrated multilingual C# UI support for 130+ languages to expand the product into 2 new markets and 3 enterprise customers.',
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
      'Mentoring students and organizers at 50+ hackathons across Canada and the US, helping grow and sustain hacker communities!',
  },
  {
    org: 'ivey-scotiabank-digital-banking-lab/',
    href: 'https://www.ivey.uwo.ca/scotiabank-digital-banking-lab/',
    role: 'technical research assistant • jan 2026 - present',
    description:
      'Conducted a user-centered redesign of the public website by translating technical requirements into clear information architecture and accessible content strategy, while supporting faculty research in fintech, blockchain, and crypto applications to contribute to early-stage frameworks.',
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
    name: 'roam/',
    href: 'https://github.com/fredisproductive/roam',
    role: 'agentic travel itinerary • started jan 2026',
    description:
      'A centralized travel planning tool where users search destinations, reorder stops via drag-and-drop, and receive LLM-powered recommendations.',
  },
  // {
  //   name: 'hack-western-12/',
  //   href: 'https://www.hackwestern.com/',
  //   role: 'sponsorships lead • mar 2025 - jan 2026',
  //   description:
  //     'Organizing corporate relations for one of Canada’s largest student-run hackathons at Western 🐴.',
  // },
]

function getLineMiddle() {
  return (LINE_TOP + (window.innerHeight - LINE_BOTTOM_GAP)) / 2
}

function BioCopy({ variant = 'sharp' }) {
  const isBlur = variant === 'blur'

  return (
    <>
      <p className={isBlur ? 'bio-lead-blur' : 'bio-lead'}>
        I build <strong>software</strong> with the <strong>people</strong> using it in mind.
      </p>
      <p>
        I study <strong>Software Engineering</strong> and <strong>Business</strong> at the{' '}
        {isBlur ? (
          <span className="bio-link">University of Western Ontario</span>
        ) : (
          <a href="https://www.uwo.ca/" target="_blank" rel="noopener noreferrer">
            University of Western Ontario
          </a>
        )}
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
    </>
  )
}

function TreeStem({ count }) {
  if (count <= 0) return null

  return (
    <span className="tree-stem" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span className="tree-stem-line" key={index}>
          │
        </span>
      ))}
    </span>
  )
}

function TreeEntry({ item, isLast, darkMode, onToggleStart }) {
  const [open, setOpen] = useState(false)
  const [stemCount, setStemCount] = useState(isLast ? 0 : 1)
  const railRef = useRef(null)
  const entryRef = useRef(null)
  const previousOpenRef = useRef(open)
  const ink = darkMode ? 'text-white' : 'text-[#3a3838]'
  const connector = open ? (isLast ? '└─>' : '├─>') : isLast ? '└──' : '├──'
  const showStem = !isLast

  useLayoutEffect(() => {
    const rail = railRef.current
    if (!rail) return undefined

    const updateStem = () => {
      if (!showStem) {
        setStemCount(0)
        return
      }

      const branch = rail.querySelector('.tree-branch-root')
      const body = rail.parentElement?.querySelector('.tree-body')
      const stems = [...rail.querySelectorAll('.tree-stem-line')]
      const sample = stems[0]
      const lineHeight = sample?.getBoundingClientRect().height || branch?.getBoundingClientRect().height || 21
      const advance =
        stems.length >= 2
          ? stems[1].getBoundingClientRect().top - stems[0].getBoundingClientRect().top
          : lineHeight + (sample ? parseFloat(getComputedStyle(sample).marginTop) || 0 : 0)
      const targetHeight = body?.offsetHeight || rail.clientHeight
      const remaining = Math.max(0, targetHeight - (branch?.offsetHeight || 0))
      const nextCount = Math.max(1, Math.ceil(remaining / Math.max(advance, 1)) + 1)
      setStemCount((current) => (current === nextCount ? current : nextCount))
    }

    updateStem()
    const observer = new ResizeObserver(updateStem)
    const body = rail.parentElement?.querySelector('.tree-body')
    if (body) observer.observe(body)
    return () => observer.disconnect()
  }, [showStem, open])

  useLayoutEffect(() => {
    if (previousOpenRef.current === open) return undefined
    previousOpenRef.current = open

    const frame = requestAnimationFrame(() => {
      const section = entryRef.current?.closest('.listing-section')
      if (!section) return

      const rect = section.getBoundingClientRect()
      const lineTop = LINE_TOP
      const lineBottom = window.innerHeight - LINE_BOTTOM_GAP
      const centeredTop = lineTop + (lineBottom - lineTop - rect.height) / 2
      const targetTop = Math.max(lineTop, centeredTop)
      const targetScroll = Math.max(0, window.scrollY + rect.top - targetTop)
      window.scrollTo({ top: targetScroll, behavior: 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  return (
    <article ref={entryRef} className={`tree-entry ${isLast ? 'is-last' : ''} ${open ? 'is-open' : ''} ${ink}`}>
      <button
        ref={railRef}
        type="button"
        className="tree-rail"
        onClick={() => {
          onToggleStart()
          setOpen((value) => !value)
        }}
        aria-expanded={open}
        aria-label={open ? `Collapse ${item.org}` : `Expand ${item.org}`}
      >
        <span className="tree-branch-root">{connector}</span>
        <TreeStem count={stemCount} />
      </button>
      <div className="tree-body">
        <div className="tree-org-row">
          {item.href ? (
            <a
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="tree-org"
            >
              {item.org}
            </a>
          ) : (
            <span className="tree-org">{item.org}</span>
          )}
          {!open && (
            <button
              type="button"
              className="tree-plus"
              onClick={() => {
                onToggleStart()
                setOpen(true)
              }}
              aria-label={`Expand ${item.org}`}
            >
              +
            </button>
          )}
        </div>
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
  const [isScrolling, setIsScrolling] = useState(false)
  const hoverTimeoutRef = useRef(null)
  const scrollIdleTimeoutRef = useRef(null)
  const scrollIntentTimeoutRef = useRef(null)
  const userScrollIntentRef = useRef(false)
  const lineRef = useRef(null)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
  }, [darkMode])

  const markScrolling = () => {
    setIsScrolling(true)
    clearTimeout(scrollIdleTimeoutRef.current)
    scrollIdleTimeoutRef.current = setTimeout(() => setIsScrolling(false), 180)
  }

  const markUserScrollIntent = () => {
    userScrollIntentRef.current = true
    clearTimeout(scrollIntentTimeoutRef.current)
    scrollIntentTimeoutRef.current = setTimeout(() => {
      userScrollIntentRef.current = false
    }, 1200)
  }

  const suppressScrollReveal = () => {
    userScrollIntentRef.current = false
    clearTimeout(scrollIntentTimeoutRef.current)
    clearTimeout(scrollIdleTimeoutRef.current)
    setIsScrolling(false)
  }

  useEffect(() => {
    const updateActiveSection = () => {
      const marker = window.scrollY + getLineMiddle()
      let current = SECTIONS[0].id
      let closestDistance = Infinity

      for (const section of SECTIONS) {
        const element = document.getElementById(section.id)
        if (!element) continue
        const rect = element.getBoundingClientRect()
        const sectionTop = rect.top + window.scrollY
        const sectionBottom = sectionTop + rect.height
        const distance = marker < sectionTop ? sectionTop - marker : marker > sectionBottom ? marker - sectionBottom : 0

        if (distance < closestDistance) {
          closestDistance = distance
          current = section.id
        }
        if (marker >= sectionTop && marker < sectionBottom) {
          current = section.id
          break
        }
      }

      setActiveSection(current)

      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      setScrollProgress(maxScroll > 0 ? Math.min(Math.max(window.scrollY / maxScroll, 0), 1) : 0)
    }

    const handleScroll = () => {
      updateActiveSection()
      if (userScrollIntentRef.current) markScrolling()
    }

    const handleKeyDown = (event) => {
      const scrollKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ']
      const target = event.target
      if (!scrollKeys.includes(event.key)) return
      if (target instanceof HTMLElement && target.closest('button, a, input, textarea, select, [contenteditable="true"]')) return
      markUserScrollIntent()
    }

    updateActiveSection()
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('wheel', markUserScrollIntent, { passive: true })
    window.addEventListener('touchmove', markUserScrollIntent, { passive: true })
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', updateActiveSection)
    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('wheel', markUserScrollIntent)
      window.removeEventListener('touchmove', markUserScrollIntent)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', updateActiveSection)
      clearTimeout(scrollIdleTimeoutRef.current)
      clearTimeout(scrollIntentTimeoutRef.current)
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

    const sectionCenter = element.offsetTop + element.offsetHeight / 2
    const target = id === 'about' ? 0 : Math.max(0, sectionCenter - getLineMiddle())
    suppressScrollReveal()
    window.scrollTo({ top: target, behavior: 'smooth' })
    setActiveSection(id)
    setShowMobileMenu(false)
  }

  const ink = darkMode ? 'text-white' : 'text-[#3a3838]'
  const lineColor = darkMode ? 'bg-[#E7E7E7]' : 'bg-[#191717]'

  return (
    <div className={`site-shell ${darkMode ? 'dark' : ''} ${isScrolling ? 'is-scrolling' : ''}`}>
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

      <HeroPainting darkMode={darkMode} />

      <div
        ref={lineRef}
        className="left-nav"
        onMouseEnter={openMenu}
        onMouseLeave={closeMenuSoon}
      >
        <div className="left-nav-track">
          <div className={`left-nav-line ${lineColor}`} />
          <div
            className={`left-nav-progress ${ink}`}
            style={{ top: `calc(${scrollProgress} * (100% - 1.15em))` }}
          >
            ₊˚⊹☆
          </div>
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
                <span className="left-nav-label-blur" aria-hidden="true">{section.label}</span>
                <span className="left-nav-label-sharp">{section.label}</span>
              </button>
            ))}
          </nav>
        )}
      </div>

      <main className="page-content">
        <section id="about" className={`about-section ${activeSection === 'about' ? 'is-active' : ''}`}>
          <div className="intro-heading-wrap">
            <h1 className="intro-heading intro-heading-blur" aria-hidden="true">
              <span>hello, i’m </span>
              <strong>freda!</strong>
            </h1>
            <h1 className={`intro-heading intro-heading-sharp ${ink}`}>
              <span>hello, i’m </span>
              <strong>freda!</strong>
            </h1>
          </div>

          <div className={`bio ${darkMode ? 'is-dark' : ''}`}>
            <div className="bio-blur" aria-hidden="true">
              <BioCopy variant="blur" />
            </div>
            <div className="bio-sharp">
              <BioCopy variant="sharp" />
            </div>
          </div>

          <div className="socials">
            <a
              href="https://www.linkedin.com/in/freda-z/"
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

        <section id="experience" className={`listing-section ${activeSection === 'experience' ? 'is-active' : ''}`}>
          <h2 className={`section-heading ${ink}`}>~/experience</h2>
          <div className="tree-list">
            {EXPERIENCE.map((item, index) => (
              <TreeEntry
                key={`${item.org}-${item.role}`}
                item={item}
                isLast={index === EXPERIENCE.length - 1}
                darkMode={darkMode}
                onToggleStart={suppressScrollReveal}
              />
            ))}
          </div>
        </section>

        <section id="extracurriculars" className={`listing-section ${activeSection === 'extracurriculars' ? 'is-active' : ''}`}>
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
                onToggleStart={suppressScrollReveal}
              />
            ))}
          </div>
        </section>

        <section id="work" className={`listing-section ${activeSection === 'work' ? 'is-active' : ''}`}>
          <h2 className={`section-heading ${ink}`}>~/work</h2>
          <p className={`section-intro ${ink}`}>
            ## under construction! building more projects and actual case studies to add :)
          </p>
          <div className="tree-list">
            {WORK.map((item, index) => (
              <TreeEntry
                key={`${item.org || item.name}-${item.role}`}
                item={{ ...item, org: item.org || item.name }}
                isLast={index === WORK.length - 1}
                darkMode={darkMode}
                onToggleStart={suppressScrollReveal}
              />
            ))}
          </div>
        </section>
      </main>

      <footer className="fixed left-0 right-0 text-center py-[10px] z-20 px-4" style={{ bottom: '10px' }}>
        {/* <p className={`font-['PT_Serif'] font-light italic text-[11px] mb-[5px] ${darkMode ? 'text-[#E7E7E7]' : 'text-[#191717]'}`}>
          <span className="font-bold italic">© 2025 freda zhao </span>
        </p> */}
        <p className={`font-['Manrope'] font-light text-[10px] md:text-[11px] ${darkMode ? 'text-white' : 'text-[#191717]'}`}>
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
