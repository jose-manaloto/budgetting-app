import { ScrollHeader } from "@/app/ScrollHeader";
import { Icon } from "@/app/icons";

export default function HomePage() {
  return (
    <>
      <ScrollHeader />
      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">A clearer household ledger</p>
            <h1>Shared spending, in good order.</h1>
            <p>
              Log a bill, agree on the split, and see who’s square. No spreadsheet archaeology required.
            </p>
            <div className="hero-actions">
              <a className="button" href="/login">
                <Icon name="login" />
                Open your budget
              </a>
              <a className="button button-secondary" href="#features">
                How it works
              </a>
            </div>
          </div>
          <div className="hero-card hero-ledger" aria-label="Budget preview">
            <div>
              <span>Household ledger · April</span>
              <strong>$1,284.50</strong>
            </div>
            <ul>
              <li>
                <span>Rent <small>01 Apr</small></span>
                <strong>Paid</strong>
              </li>
              <li>
                <span>Power <small>08 Apr</small></span>
                <strong>60 / 40</strong>
              </li>
              <li>
                <span>Groceries <small>12 Apr</small></span>
                <strong>Unpaid</strong>
              </li>
            </ul>
            <p className="hero-ledger-note">3 entries · all accounted for</p>
          </div>
        </section>

        <section id="features" className="section">
          <p className="eyebrow">The short version</p>
          <h2>Every bill has a place. Every person has a number.</h2>
          <div className="feature-grid">
            <article>
              <h3>Split it your way</h3>
              <p>Divide rent evenly, or set a different share for the power bill. Each transaction can have its own split.</p>
            </article>
            <article>
              <h3>Know where you stand</h3>
              <p>See who paid, what each person owes, and the simplest way to settle up.</p>
            </article>
            <article>
              <h3>Keep it among your group</h3>
              <p>Private groups keep household costs in one shared place, with access managed by your group admin.</p>
            </article>
          </div>
        </section>

        <section id="security" className="section panel">
          <p className="eyebrow">A private place for shared costs</p>
          <h2>Just your people, and the bills between you.</h2>
          <p>
            An admin invites the people in your household and manages access. Your budget stays with the group.
          </p>
        </section>
      </main>
    </>
  );
}
