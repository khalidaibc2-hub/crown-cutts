"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  SALON,
  CATEGORIES,
  CATEGORY_IMAGES,
  TIME_SLOTS,
  REVIEWS,
  GALLERY,
  STATS,
  MARQUEE_WORDS,
  HERO_IMAGE,
  formatRs,
  formatDuration,
  buildWaLink,
} from "@/lib/salon-data";
import type { Service, Stylist, Booking } from "@/lib/types";

const Hero3D = dynamic(() => import("./Hero3D"), {
  ssr: false,
  loading: () => <div id="hero3d" className="hero-fallback" aria-hidden="true" />,
});

const WA_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.5 14.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.48-1.77-1.65-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.5 0 1.47 1.07 2.9 1.22 3.1.15.2 2.11 3.22 5.1 4.51.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.58-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.04 2C6.56 2 2.1 6.45 2.1 11.93c0 1.75.46 3.47 1.33 4.98L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.47 0 9.93-4.45 9.93-9.93C21.98 6.45 17.52 2 12.04 2m0 18.13h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.19 8.19 0 0 1-1.26-4.37c0-4.54 3.7-8.23 8.25-8.23 4.54 0 8.23 3.69 8.23 8.23 0 4.55-3.7 8.24-8.23 8.24" />
  </svg>
);

const STEP_LABELS = ["Services", "Stylist", "Date & Time", "Your Details", "Done"];

function getNextDays(count: number) {
  const out = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    out.push({
      value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      day: i === 0 ? "Today" : d.toLocaleDateString("en-GB", { weekday: "short" }),
    });
  }
  return out;
}

interface Props {
  initialServices: Service[];
  initialStylists: Stylist[];
}

export default function SalonLanding({ initialServices, initialStylists }: Props) {
  const [services, setServices] = useState<Service[]>(initialServices);
  const [stylists, setStylists] = useState<Stylist[]>(initialStylists);
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0]);

  // Booking wizard state
  const [step, setStep] = useState(1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [stylist, setStylist] = useState("Any available stylist");
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Booking | null>(null);

  // Lightbox state
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const days = useMemo(() => getNextDays(14), []);

  // Optionally refresh from API routes on mount (keeps data live with Supabase)
  useEffect(() => {
    let active = true;
    fetch("/api/services")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.services?.length) setServices(d.services);
      })
      .catch(() => {});
    fetch("/api/stylists")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.stylists?.length) setStylists(d.stylists);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Reveal-on-scroll observer + safety net
  useEffect(() => {
    const els = Array.from(document.querySelectorAll(".reveal:not(.in)"));
    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              entries.forEach((en) => {
                if (en.isIntersecting) en.target.classList.add("in");
              });
            },
            { threshold: 0.12 }
          )
        : null;
    els.forEach((el) => {
      if (io) io.observe(el);
      else el.classList.add("in");
    });
    const timer = setTimeout(() => {
      document.querySelectorAll(".reveal:not(.in)").forEach((el) => el.classList.add("in"));
    }, 1200);
    return () => {
      io?.disconnect();
      clearTimeout(timer);
    };
  }, [activeCategory, step]);

  // Subtle 3D tilt on .tilt cards
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const handlers: Array<{ el: HTMLElement; move: (e: MouseEvent) => void; leave: () => void }> =
      [];
    document.querySelectorAll<HTMLElement>(".tilt").forEach((el) => {
      const move = (e: MouseEvent) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateY(${x * 7}deg) rotateX(${
          -y * 7
        }deg) translateY(-3px)`;
      };
      const leave = () => {
        el.style.transform = "";
      };
      el.addEventListener("mousemove", move);
      el.addEventListener("mouseleave", leave);
      handlers.push({ el, move, leave });
    });
    return () => {
      handlers.forEach(({ el, move, leave }) => {
        el.removeEventListener("mousemove", move);
        el.removeEventListener("mouseleave", leave);
      });
    };
  }, [activeCategory, services, stylists]);

  // Lightbox keyboard navigation
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowLeft")
        setLightboxIndex((i) => (i - 1 + GALLERY.length) % GALLERY.length);
      if (e.key === "ArrowRight") setLightboxIndex((i) => (i + 1) % GALLERY.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  const scrollToBooking = () => {
    const el = document.getElementById("booking");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const selectedServices = useMemo(
    () => services.filter((s) => selectedIds.includes(s.id)),
    [services, selectedIds]
  );

  const totals = useMemo(
    () => ({
      count: selectedServices.length,
      price: selectedServices.reduce((a, s) => a + s.price, 0),
      minutes: selectedServices.reduce((a, s) => a + s.durationMin, 0),
    }),
    [selectedServices]
  );

  const categoryList = useMemo(
    () => services.filter((s) => s.category === activeCategory),
    [services, activeCategory]
  );

  const categoryMeta = CATEGORY_IMAGES[activeCategory];

  const toggleService = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const canProceed = () => {
    if (step === 1) return selectedIds.length > 0;
    if (step === 2) return Boolean(stylist);
    if (step === 3) return Boolean(date && slot);
    if (step === 4) return name.trim().length >= 2 && phone.trim().length >= 7;
    return false;
  };

  const handleConfirmBooking = async () => {
    if (!canProceed()) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: name.trim(),
          customer_phone: phone.trim(),
          service_ids: selectedIds,
          services_summary: selectedServices.map((s) => s.name).join(", "),
          stylist_name: stylist,
          appointment_date: date,
          time_slot: slot,
          total_price: totals.price,
          duration_min: totals.minutes,
          source: "online",
          notes: notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save booking");
      setConfirmed(data.booking);
      setStep(5);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Booking failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetBooking = () => {
    setStep(1);
    setSelectedIds([]);
    setStylist("Any available stylist");
    setDate("");
    setSlot("");
    setName("");
    setPhone("");
    setNotes("");
    setConfirmed(null);
    setErrorMsg(null);
  };

  const genericWa = buildWaLink(
    `Assalam-o-Alaikum! I want to book an appointment at ${SALON.name}.`
  );

  const bookingWaText = `Assalam-o-Alaikum! I want to book an appointment at ${SALON.name}.\nName: ${name}\nPhone: ${phone}\nServices: ${selectedServices
    .map((s) => s.name)
    .join(", ")}\nStylist: ${stylist}\nDate: ${date} at ${slot}\nTotal: ${formatRs(
    totals.price
  )} (${formatDuration(totals.minutes)})\nPlease confirm my booking.`;

  const activePhoto = GALLERY[lightboxIndex] || GALLERY[0];

  return (
    <>
      {/* ============================ HEADER ============================ */}
      <header>
        <div className="wrap header-in">
          <a href="#top" className="brand">
            <span aria-hidden="true" className="ring-frame flat">
              <span className="disc">✂</span>
            </span>
            <span>
              <span className="brand-name">
                <span>{SALON.name}</span>{" "}
                {SALON.isSample && <span className="sample-badge">Sample</span>}
              </span>
              <span className="brand-sub">Luxury Grooming Lounge</span>
            </span>
          </a>
          <nav className="main" aria-label="Salon sections">
            <a className="nav-link" href="#services">
              Services
            </a>
            <a className="nav-link" href="#stylists">
              Stylists
            </a>
            <a className="nav-link" href="#gallery">
              Gallery
            </a>
            <a className="nav-link" href="#reviews">
              Reviews
            </a>
            <a className="nav-link" href="#contact">
              Contact
            </a>
            <Link className="nav-link" href="/admin" style={{ color: "var(--gold)" }}>
              Admin POS
            </Link>
          </nav>
          <button type="button" className="btn-gold book-now" onClick={scrollToBooking}>
            Book Now
          </button>
        </div>
      </header>

      {/* ============================ HERO ============================ */}
      <section id="top" className="hero">
        <Hero3D />
        <div
          aria-hidden="true"
          className="glow-orb"
          style={{ right: "6%", top: "2.5rem", height: "18rem", width: "18rem" }}
        />
        <div
          aria-hidden="true"
          className="glow-orb"
          style={{ bottom: "1.5rem", left: "2%", height: "13rem", width: "13rem", opacity: 0.7 }}
        />
        <div className="wrap hero-grid">
          <div className="fade-up">
            <span className="glass hero-tag">
              ✂ <span>{SALON.tagline}</span>
            </span>
            <h1>
              Look Sharp.
              <br />
              <em className="gold-text">Feel Legendary.</em>
            </h1>
            <div className="ornament left" aria-hidden="true">
              <span />
            </div>
            <p className="hero-lede">
              Precision haircuts, royal hot-towel shaves, colour and grooming rituals — booked in
              under a minute, confirmed on WhatsApp.{" "}
              {SALON.isSample && (
                <span>
                  Salon name, prices and photos are sample data until the real details are added.
                </span>
              )}
            </p>
            <div className="hero-ctas">
              <button type="button" className="btn-gold" onClick={scrollToBooking}>
                Book an Appointment
              </button>
              <a href="#services" className="glass btn-ghost magnetic">
                View Services &amp; Prices
              </a>
              <a
                href={genericWa}
                target="_blank"
                rel="noreferrer"
                aria-label="Chat on WhatsApp"
                className="btn-wa magnetic"
              >
                {WA_ICON}
                WhatsApp
              </a>
            </div>
            <div className="hero-meta">
              <span>
                <span aria-hidden="true" className="stars">
                  ★★★★★
                </span>{" "}
                <strong>4.9</strong> {SALON.isSample ? "sample rating" : "client rating"}
              </span>
              <span aria-hidden="true" className="sep" />
              <span>{SALON.hours}</span>
              <span aria-hidden="true" className="sep" />
              <span>
                Call / WhatsApp:{" "}
                <a href={`tel:${SALON.phoneDisplay}`}>{SALON.phoneDisplay}</a>
              </span>
            </div>
          </div>
          <div className="hero-photo">
            <div aria-hidden="true" className="hero-offset" />
            <div className="hero-frame glass">
              <img src={HERO_IMAGE} alt="Luxury salon interior with black and gold barber chairs" />
              <div className="shade" />
              <div className="cap">
                <p className="kicker">Luxury Grooming Lounge</p>
                <p className="t">Walk in tired. Walk out razor-sharp.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================ MARQUEE ============================ */}
      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((halfIdx) => (
            <span className="marquee-half" key={halfIdx}>
              {MARQUEE_WORDS.map((word) => (
                <span className="marquee-item" key={`${halfIdx}-${word}`}>
                  <span className="txt">{word}</span>
                  <span className="dot" />
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      {/* ============================ STATS ============================ */}
      <section className="stats">
        <div className="wrap stats-grid">
          {STATS.map((s) => (
            <div className="stat reveal" key={s.label}>
              <p className="value gold-text">{s.value}</p>
              <p className="label">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ============================ SERVICES ============================ */}
      <section id="services" className="section">
        <div className="wrap">
          <div className="sec-head reveal">
            <p className="kicker">Services &amp; Pricing</p>
            <h2>Crafted For Your Signature Look</h2>
            <div className="ornament" aria-hidden="true">
              <span />
            </div>
            <p className="sub">
              Choose a category to explore treatments, durations and transparent PKR pricing.
            </p>
          </div>

          <div className="tabs" role="tablist" aria-label="Service categories">
            {CATEGORIES.map((c) => {
              const on = c === activeCategory;
              return (
                <button
                  key={c}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setActiveCategory(c)}
                  className={`tab ${on ? "btn-gold" : "glass"}`}
                >
                  {c}
                </button>
              );
            })}
          </div>

          {categoryMeta && (
            <div className="step-in premium-card glass cat-banner" key={activeCategory}>
              <img className="service-img" src={categoryMeta.image} alt={categoryMeta.alt} />
              <div className="shade" />
              <div className="cap">
                <p className="kicker">
                  {categoryList.length} services
                  {SALON.isSample ? " · Sample photo & prices" : ""}
                </p>
                <h3>{activeCategory}</h3>
                <p className="blurb">{categoryMeta.blurb}</p>
              </div>
            </div>
          )}

          <div className="service-grid">
            {categoryList.map((s) => (
              <article
                className="tilt premium-card glass reveal in service-card"
                key={s.id}
              >
                <div className="service-media">
                  <img className="service-img" loading="lazy" src={s.image} alt={s.alt} />
                  <div className="shade" />
                  <span className="glass chip-price">{formatRs(s.price)}</span>
                  <span className="chip-dur">⏱ {formatDuration(s.durationMin)}</span>
                  {SALON.isSample && (
                    <span className="chip-sample">
                      <span className="sample-badge">Sample</span>
                    </span>
                  )}
                </div>
                <div className="service-body">
                  <h3>{s.name}</h3>
                  <p>{s.description}</p>
                  <div className="service-foot">
                    <div>
                      <p className="lbl">Price</p>
                      <p className="price">{formatRs(s.price)}</p>
                    </div>
                    <button
                      type="button"
                      className="btn-gold book-this"
                      onClick={() => {
                        setSelectedIds((prev) =>
                          prev.includes(s.id) ? prev : [...prev, s.id]
                        );
                        setConfirmed(null);
                        setStep(1);
                        scrollToBooking();
                      }}
                    >
                      Book This
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============================ BOOKING WIZARD ============================ */}
      <section id="booking" className="section booking">
        <div className="wrap">
          <div className="sec-head reveal">
            <p className="kicker">Instant Booking</p>
            <h2>Book Your Chair in 60 Seconds</h2>
            <div className="ornament" aria-hidden="true">
              <span />
            </div>
            <p className="sub">
              Pick your services, preferred stylist, date and time — saved directly to our salon
              queue with instant WhatsApp confirmation.
            </p>
          </div>

          <div className="wizard glass reveal">
            <div className="progress">
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${((step - 1) / 4) * 80}%` }}
                />
              </div>
              <ol className="step-dots">
                {STEP_LABELS.map((label, i) => {
                  const cls = step > i + 1 ? "done" : step === i + 1 ? "current" : "";
                  return (
                    <li className={cls} key={label}>
                      {step > i + 1 ? (
                        <span className="step-dot btn-gold">✓</span>
                      ) : (
                        <span className="step-dot">{i + 1}</span>
                      )}
                      <span className="step-label">{label}</span>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="summary-bar">
              <span className="count">
                {totals.count} service{totals.count === 1 ? "" : "s"}
              </span>
              <span className="total">{formatRs(totals.price)}</span>
              <span className="dur">⏱ {formatDuration(totals.minutes)}</span>
              <span className="when">
                {stylist}
                {date && slot ? ` · ${date} · ${slot}` : ""}
              </span>
            </div>

            <div className="wizard-body">
              {step === 1 && (
                <div className="step-in">
                  <h3 className="step-title">1 · Choose your service(s)</h3>
                  <div className="pick-grid">
                    {services.map((s) => {
                      const on = selectedIds.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          className="pick"
                          aria-pressed={on}
                          onClick={() => toggleService(s.id)}
                        >
                          <span className="row">
                            <span className="nm">{s.name}</span>
                            <span aria-hidden="true" className="tick">
                              ✓
                            </span>
                          </span>
                          <span className="cat">{s.category}</span>
                          <span className="pr">
                            {formatRs(s.price)} <span>· {formatDuration(s.durationMin)}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="step-in">
                  <h3 className="step-title">2 · Choose your stylist</h3>
                  <div className="pick-grid">
                    {["Any available stylist", ...stylists.map((s) => s.name)].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className="pick stylist-pick"
                        aria-pressed={stylist === n}
                        onClick={() => setStylist(n)}
                      >
                        {n}{" "}
                        {SALON.isSample && n !== "Any available stylist" && (
                          <span className="sample-badge">Sample</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="step-in">
                  <h3 className="step-title">3 · Pick date &amp; time</h3>
                  <p className="field-label">Date</p>
                  <div className="date-row">
                    {days.map((d) => (
                      <button
                        key={d.value}
                        type="button"
                        className="date-chip"
                        aria-pressed={date === d.value}
                        onClick={() => setDate(d.value)}
                      >
                        <span className="d">{d.day}</span>
                        <span className="n">{d.label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="field-label flush">Time slot</p>
                  <div className="slot-grid">
                    {TIME_SLOTS.map((sl) => (
                      <button
                        key={sl}
                        type="button"
                        className="slot-chip"
                        aria-pressed={slot === sl}
                        onClick={() => setSlot(sl)}
                      >
                        {sl}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="step-in">
                  <h3 className="step-title">4 · Your details</h3>
                  <div className="form-grid">
                    <label className="field">
                      <span className="field-label">Full Name *</span>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Ali Raza"
                        autoComplete="name"
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Phone / WhatsApp *</span>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. 03001234567"
                        autoComplete="tel"
                      />
                    </label>
                  </div>
                  <label className="field" style={{ marginTop: "1rem", display: "block" }}>
                    <span className="field-label">Notes (optional)</span>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Any fade preference or special request..."
                    />
                  </label>
                  {errorMsg && (
                    <p style={{ color: "#f87171", marginTop: "0.75rem", fontSize: "0.9rem" }}>
                      {errorMsg}
                    </p>
                  )}
                </div>
              )}

              {step === 5 && confirmed && (
                <div className="step-in done-panel">
                  <div className="done-icon btn-gold">✓</div>
                  <h3>Appointment Confirmed!</h3>
                  <p className="sub">
                    Ref: <strong>{confirmed.id.slice(0, 8).toUpperCase()}</strong> · Saved to our
                    salon queue. Send the summary on WhatsApp for instant confirmation.
                  </p>
                  <div className="done-summary glass">
                    <div>
                      <span>Client</span>
                      <strong>
                        {confirmed.customer_name} ({confirmed.customer_phone})
                      </strong>
                    </div>
                    <div>
                      <span>Services</span>
                      <strong>{confirmed.services_summary}</strong>
                    </div>
                    <div>
                      <span>Stylist</span>
                      <strong>{confirmed.stylist_name}</strong>
                    </div>
                    <div>
                      <span>When</span>
                      <strong>
                        {confirmed.appointment_date} · {confirmed.time_slot}
                      </strong>
                    </div>
                    <div>
                      <span>Total</span>
                      <strong className="gold-text">
                        {formatRs(confirmed.total_price)} ({formatDuration(confirmed.duration_min)})
                      </strong>
                    </div>
                  </div>
                  <div className="hero-ctas" style={{ justifyContent: "center" }}>
                    <a
                      href={buildWaLink(bookingWaText)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-wa"
                    >
                      {WA_ICON}
                      Confirm on WhatsApp
                    </a>
                    <button type="button" className="glass btn-ghost" onClick={resetBooking}>
                      Book Another
                    </button>
                  </div>
                </div>
              )}
            </div>

            {step < 5 && (
              <div className="wizard-nav">
                <button
                  type="button"
                  className="glass btn-ghost"
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  disabled={step === 1}
                >
                  ← Back
                </button>
                {step < 4 ? (
                  <button
                    type="button"
                    className="btn-gold"
                    disabled={!canProceed()}
                    onClick={() => setStep((s) => s + 1)}
                  >
                    Continue →
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-gold"
                    disabled={!canProceed() || submitting}
                    onClick={handleConfirmBooking}
                  >
                    {submitting ? "Saving..." : "Confirm Booking ✓"}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============================ STYLISTS ============================ */}
      <section id="stylists" className="section">
        <div className="wrap">
          <div className="sec-head reveal">
            <p className="kicker">Master Barbers</p>
            <h2>Meet the Craftsmen</h2>
            <div className="ornament" aria-hidden="true">
              <span />
            </div>
            <p className="sub">Dedicated specialists in fades, straight-razor work and colour.</p>
          </div>
          <div className="stylist-grid">
            {stylists.map((st) => (
              <article className="tilt premium-card glass reveal stylist" key={st.name}>
                <div className="ring-frame">
                  <img loading="lazy" src={st.image} alt={st.alt} />
                </div>
                <div className="name-row">
                  <h3>{st.name}</h3>
                  {SALON.isSample && <span className="sample-badge">Sample</span>}
                </div>
                <p className="spec">{st.specialty}</p>
                <div className="badges">
                  <span className="glass badge rate">
                    ★ {Number(st.rating || 4.9).toFixed(1)}{" "}
                    {SALON.isSample ? "sample rating" : "rating"}
                  </span>
                  <span className="glass badge">{st.experience}</span>
                </div>
                <button
                  type="button"
                  className="book-with magnetic"
                  onClick={() => {
                    setStylist(st.name);
                    setConfirmed(null);
                    setStep(selectedIds.length ? 2 : 1);
                    scrollToBooking();
                  }}
                >
                  Book with {st.name.replace("Sample ", "")}
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============================ GALLERY ============================ */}
      <section id="gallery" className="section">
        <div className="wrap">
          <div className="sec-head reveal">
            <p className="kicker">Lookbook</p>
            <h2>Signature Finishes</h2>
            <div className="ornament" aria-hidden="true">
              <span />
            </div>
            <p className="sub">Tap any frame to inspect up close.</p>
          </div>
          <div className="gallery-grid">
            {GALLERY.map((g, i) => (
              <button
                key={g.title}
                type="button"
                className="gallery-card reveal"
                onClick={() => {
                  setLightboxIndex(i);
                  setLightboxOpen(true);
                }}
              >
                <img className="gallery-img" loading="lazy" src={g.image} alt={g.alt} />
                <span aria-hidden="true" className="glass gallery-zoom">
                  ⤢
                </span>
                <span className="gallery-cap">
                  <span className="t">{g.title}</span>
                  <span className="tag">{g.tag}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ============================ REVIEWS ============================ */}
      <section id="reviews" className="section">
        <div className="wrap">
          <div className="sec-head reveal">
            <p className="kicker">Client Stories</p>
            <h2>What Gentlemen Say</h2>
            <div className="ornament" aria-hidden="true">
              <span />
            </div>
          </div>
          <div className="review-grid">
            {REVIEWS.map((r) => (
              <article className="tilt premium-card glass reveal review" key={r.name}>
                <div className="top">
                  <span aria-hidden="true" className="quote gold-text">
                    “
                  </span>
                  <p className="stars" aria-label={`${r.stars} out of 5 stars`}>
                    {Array.from({ length: 5 }).map((_, idx) =>
                      idx < r.stars ? (
                        <span key={idx}>★</span>
                      ) : (
                        <span key={idx} className="off">
                          ★
                        </span>
                      )
                    )}
                  </p>
                </div>
                <p className="text">{r.text}</p>
                <div className="who">
                  <span aria-hidden="true" className="ring-frame flat">
                    <span className="disc">{r.name.replace("Sample Client ", "")}</span>
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <p className="nm">{r.name}</p>
                    <p className="sv">{r.service}</p>
                  </div>
                  {SALON.isSample && <span className="sample-badge">Sample</span>}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============================ CONTACT ============================ */}
      <section id="contact" className="section">
        <div className="wrap">
          <div className="contact-card glass reveal">
            <div>
              <p className="kicker">Visit Us</p>
              <h2>Ready for Your Next Cut?</h2>
              <p className="sub">{SALON.address}</p>
              <p className="sub">{SALON.hours}</p>
            </div>
            <div className="hero-ctas">
              <a
                href={genericWa}
                target="_blank"
                rel="noreferrer"
                className="btn-wa magnetic"
              >
                {WA_ICON}
                WhatsApp
              </a>
              <a href={`tel:${SALON.phoneDisplay}`} className="glass btn-ghost btn-call magnetic">
                Call {SALON.phoneDisplay}
              </a>
              <a
                href={`https://www.google.com/maps/search/${encodeURIComponent(
                  SALON.isSample ? "hair salon near me" : SALON.address
                )}`}
                target="_blank"
                rel="noreferrer"
                className="glass btn-ghost magnetic"
              >
                Directions →
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ============================ FOOTER ============================ */}
      <footer className="footer">
        <div className="wrap footer-in">
          <p>
            © {new Date().getFullYear()} {SALON.name}. Luxury Grooming Lounge.
          </p>
          <div style={{ display: "flex", gap: "1.25rem", alignItems: "center" }}>
            <a href="#services">Services</a>
            <a href="#booking">Book</a>
            <Link href="/admin" style={{ color: "var(--gold)" }}>
              Admin POS
            </Link>
          </div>
        </div>
      </footer>

      {/* ============================ LIGHTBOX ============================ */}
      {lightboxOpen && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxOpen(false);
          }}
        >
          <button
            type="button"
            className="lb-btn lb-close glass"
            aria-label="Close"
            onClick={() => setLightboxOpen(false)}
          >
            ✕
          </button>
          <button
            type="button"
            className="lb-btn lb-prev glass"
            aria-label="Previous"
            onClick={() =>
              setLightboxIndex((i) => (i - 1 + GALLERY.length) % GALLERY.length)
            }
          >
            ‹
          </button>
          <figure className="lb-fig pop-in" key={lightboxIndex}>
            <img src={activePhoto.image} alt={activePhoto.alt} />
            <figcaption>
              <strong>{activePhoto.title}</strong>
              <span>
                {activePhoto.tag} · {lightboxIndex + 1} / {GALLERY.length}
              </span>
            </figcaption>
          </figure>
          <button
            type="button"
            className="lb-btn lb-next glass"
            aria-label="Next"
            onClick={() => setLightboxIndex((i) => (i + 1) % GALLERY.length)}
          >
            ›
          </button>
        </div>
      )}
    </>
  );
}
