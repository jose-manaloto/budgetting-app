import { ScrollHeader } from "@/app/ScrollHeader";
import { Icon } from "@/app/icons";

export default function HomePage() {
  return (
    <>
      <ScrollHeader />
      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">Shared budget tracking</p>
            <h1>Split household costs without the spreadsheet drama.</h1>
            <p>
              Track shared transactions, assign custom percentages, and see who is ahead or behind at a glance.
            </p>
            <div className="hero-actions">
              <a className="button" href="/login">
                <Icon name="login" />
                Open budget
              </a>
              <a className="button button-secondary" href="#features">
                See features
              </a>
            </div>
          </div>
          <div className="hero-card" aria-label="Budget preview">
            <div>
              <span>This month</span>
              <strong>$1,284.50</strong>
            </div>
            <ul>
              <li>
                <span>Rent</span>
                <strong>Paid</strong>
              </li>
              <li>
                <span>Power bill</span>
                <strong>60 / 40</strong>
              </li>
              <li>
                <span>Groceries</span>
                <strong>Unpaid</strong>
              </li>
            </ul>
          </div>
        </section>

        <section id="features" className="section">
          <p className="eyebrow">MVP scope</p>
          <h2>Everything a small shared budget needs.</h2>
          <div className="feature-grid">
            <article>
              <h3>Custom splits</h3>
              <p>Assign each person a whole-number percentage and validate every transaction totals 100%.</p>
            </article>
            <article>
              <h3>Owed balances</h3>
              <p>Amounts are stored in cents and balances are computed from what each person paid and owes.</p>
            </article>
            <article>
              <h3>Admin users</h3>
              <p>A seeded super user can add people and set their initial passwords inside the app.</p>
            </article>
          </div>
        </section>

        <section id="security" className="section panel">
          <p className="eyebrow">Private by default</p>
          <h2>No public sign-up page.</h2>
          <p>
            Access is managed by the super user. Sessions use HttpOnly cookies, and only hashed session tokens are
            stored in Postgres.
          </p>
        </section>
      </main>
    </>
  );
}
