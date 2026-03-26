import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './LandingPage.css';

function LandingPage() {
  const navigate = useNavigate();
  const observerRef = useRef(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('botella_theme') || 'dark');
  const [showPopup, setShowPopup] = useState(false);
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('botella_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const goToChat = (e) => {
    e.preventDefault();
    navigate('/login');
  };

  const openPopup = (e) => {
    e.preventDefault();
    setShowPopup(true);
    setEmail('');
    setSubmitted(false);
  };

  const handleEmailSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
  };

  const smoothScroll = (e, id) => {
    e.preventDefault();
    document.querySelector(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  // Intersection observer for fade-in animations
  useEffect(() => {
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('lp-visible');
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    document.querySelectorAll('.lp-animate').forEach((el) => {
      observerRef.current.observe(el);
    });

    return () => observerRef.current?.disconnect();
  }, []);

  return (
    <div className="lp">
      {/* NAV */}
      <nav className="lp-nav">
        <span className="lp-logo">Botella<b>.</b></span>
        <div className="lp-nav-links">
          <a href="#features" onClick={(e) => smoothScroll(e, '#lp-features')}>Features</a>
          <a href="#metrics" onClick={(e) => smoothScroll(e, '#lp-metrics')}>Metrics</a>
          <a href="#contact" onClick={(e) => smoothScroll(e, '#lp-contact')}>Contact</a>
        </div>
        <div className="lp-nav-right">
          <button className="lp-theme-btn" onClick={toggleTheme} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
            {theme === 'dark' ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            )}
          </button>
          <a href="/chat" className="lp-nav-cta" onClick={goToChat}>Try Botella</a>
        </div>
      </nav>

      {/* HERO */}
      <section className="lp-hero">
        <div className="lp-hero-tag">AI Agent for Liquor Stores</div>
        <h1>Run your store.<br /><i>Without the guesswork.</i></h1>
        <p>Botella is an AI agent for liquor stores. It tells you what to sell, when to reorder, who your best customers are — and sends you updates automatically on WhatsApp and email.</p>
        <div className="lp-btns">
          <a href="#" className="lp-btn-fill" onClick={openPopup}>Book a Free Demo</a>
          <a href="#features" className="lp-btn-line" onClick={(e) => smoothScroll(e, '#lp-features')}>See Features →</a>
        </div>
      </section>

      {/* METRICS BAR */}
      <div className="lp-metrics-bar">
        {[
          { n: '2s', l: 'Average response time' },
          { n: '30%', l: 'Avg reduction in stockouts' },
          { n: 'Day 1', l: 'Ready, no training needed' },
          { n: '40%', l: 'Less time on admin tasks' },
          { n: '15%', l: 'Avg margin improvement' },
        ].map((m, i) => (
          <div className="lp-mbar lp-animate" key={i} style={{ transitionDelay: `${i * 0.08}s` }}>
            <div className="lp-mbar-n">{m.n}</div>
            <div className="lp-mbar-l">{m.l}</div>
          </div>
        ))}
      </div>

      {/* FEATURES */}
      <section className="lp-sec" id="lp-features">
        <div className="lp-eyebrow">What Botella Does</div>
        <h2>Everything your store<br /><i>needs to run better.</i></h2>
        <p className="lp-sec-desc">Seven modules covering every part of your operation — from the counter to your phone.</p>

        <div className="lp-feat-grid">
          {[
            { em: '📦', t: 'Inventory', d: 'Real-time stock levels, low-stock alerts, dead stock detection and expiry tracking. Always know what you have.' },
            { em: '👤', t: 'Customer Intelligence', d: 'Full purchase history, VIP detection and smart product recommendations based on what your customers actually buy.' },
            { em: '📊', t: 'Sales Insights', d: 'Top products, peak hours, category performance and basket analysis — daily, weekly and monthly.' },
            { em: '🔄', t: 'Reorder & Procurement', d: 'Automated reorder suggestions based on your actual sales velocity. Never run out of your best sellers.' },
            { em: '💰', t: 'Margin Intelligence', d: 'Margin by product, brand and category. Know exactly what\'s making you money — and what isn\'t.' },
            { em: '🤖', t: 'Selling Suggestions', d: 'Botella tells your staff what to push — based on margin, stock levels, season and what similar customers have bought.' },
          ].map((f, i) => (
            <div className="lp-feat lp-animate" key={i} style={{ transitionDelay: `${i * 0.08}s` }}>
              <span className="lp-feat-em">{f.em}</span>
              <div className="lp-feat-t">{f.t}</div>
              <div className="lp-feat-d">{f.d}</div>
            </div>
          ))}
        </div>
      </section>

      {/* STORE METRICS */}
      <section className="lp-metrics-sec" id="lp-metrics">
        <div className="lp-metrics-inner">
          <div className="lp-eyebrow">Store Intelligence</div>
          <h2>Numbers that <i>actually matter.</i></h2>
          <p className="lp-sec-desc">Botella surfaces the metrics every store owner wants — without digging through reports or spreadsheets.</p>

          <div className="lp-m-grid">
            {[
              { v: '$', l: 'Revenue per Day', d: 'Today vs yesterday, vs same day last week. Always in context.' },
              { v: '%', l: 'Gross Margin', d: 'By product, brand and category. See where you\'re making money and where you\'re not.' },
              { v: '🔝', l: 'Top Selling Products', d: 'By volume and by value. Updated in real time, every single day.' },
              { v: '📉', l: 'Dead Stock Alerts', d: 'Products that haven\'t moved in 30, 60 or 90 days — flagged automatically.' },
              { v: '🕐', l: 'Peak Hours', d: 'When is your store busiest? Staff accordingly, never be caught short.' },
              { v: '👑', l: 'Top Customers', d: 'Who spends the most, how often they visit and what they always buy.' },
              { v: '🔁', l: 'Reorder Forecast', d: 'Which products will run out and when — calculated from your actual sales pace.' },
              { v: '📦', l: 'Stock Accuracy', d: 'Variance between system count and physical count — flagged automatically.' },
            ].map((m, i) => (
              <div className="lp-m-card lp-animate" key={i} style={{ transitionDelay: `${i * 0.06}s` }}>
                <div className="lp-m-val">{m.v}</div>
                <div className="lp-m-label">{m.l}</div>
                <div className="lp-m-desc">{m.d}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHATSAPP & EMAIL */}
      <section className="lp-notif-sec">
        <div className="lp-eyebrow">Automatic Updates</div>
        <h2>Your store updates you.<br /><i>Not the other way around.</i></h2>
        <p className="lp-sec-desc">Botella sends automatic digests to your WhatsApp and email — so you always know what's happening, even when you're not there.</p>

        <div className="lp-notif-grid">
          {/* WhatsApp Card */}
          <div className="lp-notif-card lp-animate">
            <div className="lp-notif-head">
              <span className="lp-notif-icon">💬</span>
              <span className="lp-notif-platform">WhatsApp</span>
              <span className="lp-notif-tag">Daily · 8am</span>
            </div>
            <div className="lp-notif-body">
              <div className="lp-notif-msg">
                <div className="lp-notif-msg-title">☀️ Good morning — here's your store summary</div>
                <div className="lp-notif-msg-text">
                  Yesterday's revenue: <strong>$4,820</strong> (+12% vs last Tuesday)<br /><br />
                  Top seller: Bud Light 12pk — 94 units<br />
                  Low stock alert: Jim Beam 750ml — 6 bottles left<br />
                  Dead stock: Barefoot Merlot hasn't moved in 42 days<br /><br />
                  <strong>Suggested push today:</strong> Jack Daniel's 375ml — high margin, good stock
                </div>
                <div className="lp-notif-msg-time">Sent automatically every morning</div>
              </div>
              <div className="lp-notif-msg">
                <div className="lp-notif-msg-title">⚠️ Reorder Alert</div>
                <div className="lp-notif-msg-text">Maker's Mark 750ml will run out in ~3 days at current pace. Reorder now?</div>
                <div className="lp-notif-msg-time">Sent when stock drops below threshold</div>
              </div>
            </div>
          </div>

          {/* Email Card */}
          <div className="lp-notif-card lp-animate" style={{ transitionDelay: '0.1s' }}>
            <div className="lp-notif-head">
              <span className="lp-notif-icon">✉️</span>
              <span className="lp-notif-platform">Email</span>
              <span className="lp-notif-tag">Weekly · Monday</span>
            </div>
            <div className="lp-notif-body">
              <div className="lp-notif-msg">
                <div className="lp-notif-msg-title">📊 Weekly Business Review — Week 10</div>
                <div className="lp-notif-msg-text">
                  Total revenue: <strong>$28,400</strong> (+8% vs last week)<br />
                  Gross margin: <strong>24.3%</strong> (up from 22.1%)<br /><br />
                  Best performing category: Premium Whisky<br />
                  Biggest margin driver: Imported Beer<br />
                  Attention needed: 3 products with declining sales<br /><br />
                  <strong>Recommendation:</strong> Bundle Barefoot Pinot with cheese snacks to clear slow stock
                </div>
                <div className="lp-notif-msg-time">Sent every Monday morning</div>
              </div>
              <div className="lp-notif-msg">
                <div className="lp-notif-msg-title">📅 Monthly P&L Snapshot — February</div>
                <div className="lp-notif-msg-text">Revenue $42,000 · Cost of goods $32,000 · Gross profit $10,000 · Margin 23.8%</div>
                <div className="lp-notif-msg-time">Sent on the 1st of every month</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SELLING SUGGESTIONS */}
      <section className="lp-suggest-sec">
        <div className="lp-suggest-inner">
          <div className="lp-eyebrow">Smart Selling</div>
          <h2>Botella tells your staff<br /><i>what to sell.</i></h2>
          <p className="lp-sec-desc">Based on margin, stock levels, season and customer behaviour — Botella gives your staff real suggestions, not guesses.</p>

          <div className="lp-suggest-list">
            {[
              { icon: '📈', title: 'Push Jack Daniel\'s 375ml this weekend', desc: 'High margin (31%), good stock (240 units), trending +22% this month vs last', impact: '+Margin' },
              { icon: '🎉', title: 'Stock up on premium whiskey before Super Bowl', desc: 'Last year, premium whiskey sales spiked 3x in the 2 weeks before Super Bowl. Reorder now to avoid stockout.', impact: 'Seasonal' },
              { icon: '🧹', title: 'Bundle Barefoot Merlot with Chips to clear dead stock', desc: 'Barefoot Merlot hasn\'t sold in 38 days. Bundling with a snack at a 10% discount will move it without killing margin.', impact: 'Clear Stock' },
              { icon: '👑', title: 'Recommend Glenfiddich 12yr to customers who buy Johnnie Walker Black', desc: 'Customers who buy Johnnie Walker Black are 4x more likely to upsell to a single malt scotch when suggested at checkout.', impact: 'Upsell' },
              { icon: '🍺', title: 'Feature Blue Moon Wheat at the counter on Fridays', desc: 'Craft beer sells 2x more on Fridays. Blue Moon Wheat has your highest beer margin at 28%.', impact: 'Peak Day' },
            ].map((s, i) => (
              <div className="lp-sug lp-animate" key={i} style={{ transitionDelay: `${i * 0.08}s` }}>
                <span className="lp-sug-icon">{s.icon}</span>
                <div className="lp-sug-body">
                  <div className="lp-sug-title">{s.title}</div>
                  <div className="lp-sug-desc">{s.desc}</div>
                </div>
                <div className="lp-sug-impact">{s.impact}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SETUP STEPS */}
      <section className="lp-sec">
        <div className="lp-eyebrow">Setup</div>
        <h2>Running in <i>one week.</i></h2>
        <div className="lp-steps">
          {[
            { n: '01', t: 'We Connect to Your System', d: 'Our team connects Botella to your store data. Takes less than a day.' },
            { n: '02', t: 'Botella Learns Your Store', d: 'First week: Botella indexes your products, sales history and customers.' },
            { n: '03', t: 'Staff Start Using It', d: 'No training needed. Ask questions in plain English from day one.' },
            { n: '04', t: 'Gets Smarter Daily', d: 'By month 3 it\'s predicting demand, flagging anomalies and suggesting actions before you ask.' },
          ].map((s, i) => (
            <div className="lp-animate" key={i} style={{ transitionDelay: `${i * 0.1}s` }}>
              <div className="lp-step-n">{s.n}</div>
              <div className="lp-step-t">{s.t}</div>
              <div className="lp-step-d">{s.d}</div>
            </div>
          ))}
        </div>
      </section>

      <hr className="lp-rule" />

      {/* CTA */}
      <section className="lp-cta" id="lp-contact">
        <div className="lp-eyebrow" style={{ display: 'flex', justifyContent: 'center' }}>Get Started</div>
        <h2>See Botella in your<br /><i>store.</i></h2>
        <p>30-minute demo. No commitment. We'll show it live with your actual store data.</p>
        <div className="lp-btns">
          <a href="#" className="lp-btn-fill" onClick={openPopup}>Try Botella Now</a>
          <a href="#" className="lp-btn-line" onClick={openPopup}>Send an Email</a>
        </div>
        <p className="lp-cta-note">No commitment · 30-day free trial · Setup in under a week</p>
      </section>

      {/* FOOTER */}
      <footer className="lp-footer">
        <span className="lp-f-logo">Botella<b>.</b></span>
        <span className="lp-f-note">© 2026 Botella. All rights reserved.</span>
      </footer>

      {/* EMAIL POPUP */}
      {showPopup && (
        <div className="lp-popup-overlay" onClick={() => setShowPopup(false)}>
          <div className="lp-popup" onClick={(e) => e.stopPropagation()}>
            <button className="lp-popup-close" onClick={() => setShowPopup(false)}>×</button>
            {!submitted ? (
              <>
                <h3>Get Started with Botella</h3>
                <p>Enter your email and we'll set up a free demo for your store.</p>
                <form onSubmit={handleEmailSubmit} className="lp-popup-form">
                  <input
                    type="email"
                    placeholder="you@yourstore.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoFocus
                    required
                  />
                  <button type="submit">Submit</button>
                </form>
              </>
            ) : (
              <div className="lp-popup-success">
                <span className="lp-popup-check">✓</span>
                <h3>Thank you!</h3>
                <p>We will contact you soon.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default LandingPage;
