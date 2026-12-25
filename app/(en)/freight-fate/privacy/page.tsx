import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";

export const metadata = {
  title: "Freight Fate Privacy Policy",
  description: "What Freight Fate and its online features on orinks.net collect, why, and how to delete it.",
};

const link = "font-semibold text-action underline hover:no-underline";

/** The Freight Fate privacy policy. English only. */
export default function FreightFatePrivacyPolicyPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Freight Fate Privacy Policy" intro="Effective date: December 25, 2026" />

      <Section title="Who we are">
        <p>
          Freight Fate is a trucking career game made by Joshua Tubbs, an individual developer in New Jersey, USA.
          This policy covers the game on iPhone, iPad, Android, Windows, and Mac, and the Freight Fate online
          features on orinks.net.
        </p>
      </Section>

      <Section title="What the game collects, and why">
        <p>You can play Freight Fate without an account and without any online feature. The online features below are optional.</p>

        <h3>orinks.net account</h3>
        <p>
          If you create an orinks.net account, our sign-in provider, Clerk, holds your email address and sign-in
          details. orinks.net stores a driver ID, a driver name you choose, and a hashed copy of the token that lets
          the game post for you. The game keeps that token on your device, in the system password store when one is
          available.
        </p>
        <p>
          When you connect the game to your account, the game sends a hashed machine key. On Windows it is made from
          the computer&apos;s network adapter address and computer name. On other platforms it is made from the
          computer name and a random key saved with the game&apos;s data. The server only compares it, so connecting
          the same computer again replaces its entry instead of adding another. orinks.net allows up to ten computers
          per account.
        </p>

        <h3>Guest drivers</h3>
        <p>
          You can go online as a guest without an account. orinks.net creates a guest driver ID, a token, and a name
          picked from word lists, such as &quot;Copper Fox 12&quot;. The game sends the hashed machine key with that
          request. A guest can appear on the drivers board. Guests do not get profiles, the road journal,
          achievements online, or cloud backup.
        </p>

        <h3>Drivers board</h3>
        <p>
          If you turn on the drivers board, the game sends short activity lines, such as &quot;Driving: Chicago to
          Dallas&quot;, with your driver ID. The board shows your driver name and that line while you are on duty. It
          keeps the current status, not a history.
        </p>

        <h3>Profile sharing and the road journal</h3>
        <p>
          If you turn on Profile sharing, orinks.net can show your driver name, career summary, achievements, board
          status, and road-journal posts on public pages. The weekly driver newspaper can mention your driver name
          and deliveries. Road-journal posts include delivery details such as cargo, origin, destination, distance,
          and whether the load was on time, plus achievements and career milestones. Turning Profile sharing off
          removes this from public pages.
        </p>

        <h3>Cloud backup</h3>
        <p>
          If you turn on cloud backup, the game uploads your career saves to your orinks.net account. Backups are
          private to your account. orinks.net keeps up to ten careers and the newest ten revisions of each. Uploads
          that fail an automatic check, and backups marked as changed outside the game, can be kept for review for up
          to 90 days.
        </p>

        <h3>Problem reports</h3>
        <p>
          If you choose Report a problem, the game sends its recent logs (<code>game.log</code> and the previous
          run&apos;s log) to orinks.net, along with the game version, the operating system and processor type, and
          whether the last run crashed. The logs can include file paths on your device. The report form opens in your
          browser. There you write what happened and enter an email address so a reply can reach you. Logs sent ahead
          for a report you never finish are deleted after one day. A finished report is emailed to the developer.
        </p>

        <h3>Radio station suggestions</h3>
        <p>
          If you suggest a radio station, orinks.net stores the station details you enter, the stream address, and
          your driver ID. The developer reviews suggestions before any are added. Once a suggestion is reviewed,
          orinks.net removes your driver ID from it. Declined suggestions keep the station details and stream address
          so the same stream is not suggested again, but not who suggested them.
        </p>

        <h3>Game Center</h3>
        <p>
          On iPhone and iPad, if you use Game Center, Apple handles your Game Center account. The game can send
          achievement progress and leaderboard scores, such as miles driven and deliveries, to Game Center.
        </p>

        <h3>Discord</h3>
        <p>
          On Windows and Mac, Discord Rich Presence is on by default and can be turned off in Settings. It passes a
          short activity line, such as driving or resting, to the Discord app on the same computer. Discord decides
          what it shows.
        </p>

        <h3>Internet radio</h3>
        <p>
          When you play an internet radio station, the game connects to that station&apos;s own streaming server, or
          to YouTube if you added a YouTube link and installed yt-dlp yourself. Those servers see your IP address.
          They are run by other people, under their own privacy policies.
        </p>

        <h3>Weather, traffic, parking, and fuel prices</h3>
        <p>
          If you turn on real weather, real traffic, or real truck parking, the game asks public services for
          conditions at the coordinates of places in the game, not your device&apos;s location. The weekly diesel
          price check downloads a public file and sends no game data. These requests are on only when the matching
          setting is on, except the diesel price, which is on by default.
        </p>

        <h3>Updates and downloads</h3>
        <p>
          On Windows and Mac, the updater checks GitHub for new versions and downloads them from GitHub, or from a
          mirror you choose. The game can also download radio station packs from its download host. On iPhone and
          iPad, updates come from the App Store. These hosts see your IP address.
        </p>

        <h3>IP addresses on orinks.net</h3>
        <p>
          Like any website, orinks.net and its hosts see the IP address of each request. orinks.net keeps an IP
          address for up to one day in counters that limit how many guest drivers, connection codes, and problem
          reports can come from one address.
        </p>
      </Section>

      <Section title="What the game does not collect">
        <ul>
          <li>The game does not read your device&apos;s location. It asks for no location permission.</li>
          <li>The game does not read your contacts.</li>
          <li>There are no ads.</li>
          <li>
            There is no analytics or tracking SDK, and the game does not track you across other companies&apos; apps
            or websites.
          </li>
          <li>The game does not sell your data.</li>
        </ul>
      </Section>

      <Section title="Third parties">
        <p>These services handle data for Freight Fate:</p>
        <ul>
          <li>Clerk, for orinks.net sign-in and account email.</li>
          <li>Convex, which stores orinks.net online data.</li>
          <li>Cloudflare, which hosts orinks.net and translates problem report text that is not in English.</li>
          <li>Resend, which emails problem reports and site notices to the developer.</li>
          <li>Apple Game Center, on iPhone and iPad.</li>
          <li>Discord, for Rich Presence on Windows and Mac.</li>
          <li>GitHub, for update checks and downloads.</li>
          <li>The download host for radio station packs (here.now).</li>
          <li>Internet radio stations and YouTube, when you play them.</li>
          <li>
            Public data services, when you turn on the matching live data: the U.S. National Weather Service,
            Environment and Climate Change Canada, state 511 and transportation department traffic feeds, truck
            parking feeds, and the Federal Reserve Bank of St. Louis for the diesel price.
          </li>
        </ul>
      </Section>

      <Section title="Children">
        <p>
          Freight Fate is not directed at children under 13. We do not knowingly collect personal information from
          children under 13. If you believe a child under 13 has sent us personal information, contact us and we will
          delete it.
        </p>
      </Section>

      <Section title="How long data is kept">
        <ul>
          <li>
            Account data, cloud backups, road-journal events, and achievements are kept while your account exists,
            except for the limits below.
          </li>
          <li>
            Station suggestions waiting for review are kept while your account exists. Reviewed suggestions are kept
            without your driver ID.
          </li>
          <li>The road journal keeps your newest 50 events.</li>
          <li>Cloud backup keeps up to ten careers and ten revisions of each.</li>
          <li>Uploads held for review are deleted after 90 days.</li>
          <li>Unfinished problem report drafts are deleted after one day.</li>
          <li>Rate-limit counters, which can include an IP address, are cleared within about one day.</li>
          <li>Connection codes expire within about twelve minutes.</li>
          <li>
            Problem reports that were emailed to the developer are kept in the developer&apos;s email for as long as
            needed. They are not stored as records on the site after they are sent.
          </li>
          <li>Unused guest drivers are deleted automatically after 90 days.</li>
        </ul>
      </Section>

      <Section title="Deleting your data">
        <p>
          To delete your orinks.net account, go to{" "}
          <Link className={link} href="/account/delete">https://orinks.net/account/delete</Link>, or in the game open
          Online, then Delete account, which opens that page. Deleting the account removes your driver, connected
          computers and tokens, cloud backups, road journal, achievements, board status, station suggestions still
          waiting for review, and newspaper tallies from orinks.net. Past issues of the driver newspaper no longer
          name a deleted driver. Careers saved on your device stay there.
        </p>
        <p>
          You can also ask for deletion by email at <a className={link} href="mailto:contact@orinks.net">contact@orinks.net</a>{" "}
          or through <Link className={link} href="/contact">https://orinks.net/contact</Link>. Guest drivers have no
          account page, so a guest who wants a guest driver deleted can email us. Unused guest drivers are deleted
          automatically after 90 days.
        </p>
      </Section>

      <Section title="Security">
        <p>
          Connections use HTTPS. Driver tokens are stored on the server only as hashes. Access to your cloud backups
          requires your account or your game&apos;s token.
        </p>
      </Section>

      <Section title="Changes">
        <p>If this policy changes, the new version will be posted on this page with a new effective date.</p>
      </Section>

      <Section title="Contact">
        <p>
          Joshua Tubbs
          <br />
          Email: <a className={link} href="mailto:contact@orinks.net">contact@orinks.net</a>
          <br />
          Contact form: <Link className={link} href="/contact">https://orinks.net/contact</Link>
        </p>
      </Section>
    </div>
  );
}
