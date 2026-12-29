import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import data from "@/data/freight-fate-playlist-songs.json";
import { playlistUrl } from "@/lib/playlists";

export const metadata = {
  title: "Freightfate Trucker Songs",
  description: "The songs on the Freightfate Trucker Songs playlist and the Freight Fate achievement each one is tied to.",
};

type Song = {
  achievementId: string;
  song: string;
  artist: string;
  achievement: string;
  hidden: boolean;
  billboard: string | null;
};

const songs = data.songs as Song[];

// Hidden achievements keep their names secret in the game until a driver
// earns them, so the page does not name them either.
function gameTie(song: Song) {
  const achievement = song.hidden ? "Hidden achievement" : `Achievement: ${song.achievement}`;
  return song.billboard ? `${achievement}. ${song.billboard}` : achievement;
}

export default function FreightFateSongsPage() {
  return (
    <>
      <PageHeader
        title="Freightfate Trucker Songs"
        intro="The songs on the Freightfate Trucker Songs playlist, in playlist order, and what each one is tied to in Freight Fate."
      />
      <Section>
        <p>
          <a href={playlistUrl(data.playlist)}>Open Freightfate Trucker Songs on Spotify</a>
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <caption className="mb-2 text-left font-semibold">{songs.length} songs</caption>
            <thead>
              <tr className="border-b border-line-strong">
                <th className="py-2 pr-4" scope="col">Song</th>
                <th className="py-2 pr-4" scope="col">Artist</th>
                <th className="py-2" scope="col">In Freight Fate</th>
              </tr>
            </thead>
            <tbody>
              {songs.map((song) => (
                <tr className="border-b border-line align-top" key={song.achievementId}>
                  <th className="py-2 pr-4 font-semibold" scope="row">{song.song}</th>
                  <td className="py-2 pr-4">{song.artist}</td>
                  <td className="py-2">{gameTie(song)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
