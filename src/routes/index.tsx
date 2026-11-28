import { createFileRoute, Link } from "@tanstack/react-router";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/")({ component: Home });

const stats = [
  { value: "870+", label: "Active Students" },
  { value: "113+", label: "Mentors" },
  { value: "4+", label: "Team-Leaders" },
  { value: "50+", label: "Programs" },
];

const features = [
  {
    title: "GLCC Newsletter",
    body: "Get matched with experienced mentors who can help you improve your English skills and navigate cultural differences.",
    to: "/newsletter" as const,
  },
  {
    title: "GLCC Publications",
    body: "Access publications, research papers, and resources to support your language learning journey and academic success.",
    to: "/publications" as const,
  },
  {
    title: "YouTube @RSUGlobal",
    body: "Access a library of video resources covering language learning, cultural insights, and success stories from our community.",
    href: "https://www.youtube.com/@RSUGlobal555",
  },
];

const videos = [
  {
    title: "Introduction to GLCC PAL",
    body: "An introduction to the RIC Language Center and the Data-Driven Seamless Learning theoretical framework it utilizes.",
    src: "https://www.youtube.com/embed/videoseries?list=PLarQ3z7ST7hQ",
  },
  {
    title: "Mentor Experiences and Insights",
    body: "RSU ILC Student x @eainvlog interview",
    src: "https://www.youtube.com/embed/videoseries?list=PLDZT8TYo9mV0",
  },
  {
    title: "GLCC Passport",
    body: "For this event, Thai students have to complete 3 interactive stations, then complete Station #4 - where they register and select their mentoring session for next week @ RSU Global!",
    src: "https://www.youtube.com/embed/videoseries?list=PLYf849xZ_Fx5YWS7vFujvhY3h2N6_C7nM",
  },
];

function Home() {
  return (
    <Shell bleed>
      <section className="relative flex min-h-[420px] items-center overflow-hidden bg-footer lg:min-h-[500px]">
        <img src="/images/banner.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-r from-footer/80 to-transparent" />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-12">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-3 rounded-full border border-paper/20 bg-paper/10 px-4 py-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lilac opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand" />
              </span>
              <span className="text-xs font-medium tracking-widest text-paper uppercase lg:text-sm">
                Peer-Assisted Learning Center
              </span>
            </div>
            <h1 className="mb-6 text-4xl font-bold tracking-tight text-paper sm:text-5xl lg:text-6xl">
              Empowering <span className="text-lilac">Global</span>
              <br />
              Communication
            </h1>
            <p className="mb-8 max-w-xl text-sm leading-7 text-footer-muted lg:text-lg">
              Connect with mentors, improve your English skills, and become part of Rangsit University's vibrant international community.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                to="/login"
                search={{ mode: "up", role: "mentor", next: "/desk" }}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-6 py-3 font-semibold text-paper hover:bg-brand-deep"
              >
                Join Mentorship →
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center gap-2 rounded-lg border border-paper/30 bg-paper/10 px-6 py-3 font-semibold text-paper hover:bg-paper hover:text-brand"
              >
                Learn More →
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 py-12 lg:grid-cols-4 lg:py-20">
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col items-center rounded-2xl border border-line bg-paper p-6 text-center shadow-sm">
            <h2 className="text-3xl font-bold text-brand lg:text-4xl">{stat.value}</h2>
            <p className="mt-2 text-sm font-medium text-muted">{stat.label}</p>
          </div>
        ))}
      </section>

      <section className="bg-mist">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-14 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="text-sm font-semibold tracking-wide text-brand uppercase">New for class</p>
            <h2 className="mt-2 text-3xl font-bold text-ink lg:text-4xl">Classroom GPS attendance</h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
              Mentors open a class with their phone. Students join with a class code and are marked in the room only while they stay inside the fence. Leave the area and the status becomes weak connection for one minute. Still outside after that minute, the student is absent. When the class ends, the attendance is saved.
            </p>
            <Link
              to="/desk"
              className="mt-6 inline-flex items-center rounded-lg bg-brand px-6 py-3 font-semibold text-paper hover:bg-brand-deep"
            >
              Open attendance →
            </Link>
          </div>
          <ul className="space-y-3 rounded-2xl border border-line bg-paper p-5 text-sm leading-relaxed text-ink-soft shadow-sm">
            <li className="flex gap-3"><span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-sage" /> In the room — counted present</li>
            <li className="flex gap-3"><span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-amber" /> Weak connection — 60 seconds to come back</li>
            <li className="flex gap-3"><span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-rust" /> Still out when class closes — absent on the receipt</li>
          </ul>
        </div>
      </section>

      <section className="bg-mist px-4 py-16 text-center">
        <h2 className="text-4xl font-bold tracking-wide text-ink">Why join GLCC PAL?</h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted">
          We believe in the power of peer-to-peer learning to break down language barriers and foster cultural exchange.
        </p>
        <div className="mx-auto mt-8 grid max-w-7xl gap-4 text-left md:grid-cols-3">
          {features.map((feature) => (
            <article key={feature.title} className="flex flex-col gap-3 rounded-xl border border-line bg-paper p-4 shadow-sm">
              <h3 className="text-lg font-semibold">{feature.title}</h3>
              <p className="min-h-16 text-sm text-muted">{feature.body}</p>
              {"href" in feature ? (
                <a href={feature.href} className="inline-flex w-fit rounded-lg bg-brand/10 px-4 py-2 text-sm font-medium text-brand hover:bg-brand hover:text-paper">
                  Learn More →
                </a>
              ) : (
                <Link to={feature.to} className="inline-flex w-fit rounded-lg bg-brand/10 px-4 py-2 text-sm font-medium text-brand hover:bg-brand hover:text-paper">
                  Learn More →
                </Link>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-ink lg:text-4xl">Learn Through Videos</h2>
          <p className="mx-auto mt-3 max-w-2xl text-muted">
            Watch videos to improve your English, discover campus life, and learn from experienced mentors at GLCC PAL.
          </p>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {videos.map((video) => (
            <article key={video.title} className="overflow-hidden rounded-2xl border border-line bg-paper shadow-sm">
              <iframe
                className="aspect-video w-full"
                src={video.src}
                title={video.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
              <div className="p-5 text-left">
                <h3 className="text-lg font-semibold">{video.title}</h3>
                <p className="mt-2 text-sm text-muted">{video.body}</p>
              </div>
            </article>
          ))}
        </div>
        <div className="mt-10 text-center">
          <a
            href="https://www.youtube.com/@RSUGlobal555"
            className="inline-flex rounded-lg bg-brand px-8 py-3 font-medium text-paper hover:bg-brand-deep"
          >
            View All Playlists →
          </a>
        </div>
      </section>

      <section className="bg-brand px-4 py-16 text-center text-paper">
        <h2 className="text-3xl font-bold lg:text-4xl">Ready to start your journey?</h2>
        <p className="mx-auto mt-3 max-w-xl text-paper/90">
          Whether you want to improve your English or become a mentor, there's a place for you at GLCC.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-4">
          <Link
            to="/login"
            search={{ mode: "up", role: "mentor", next: "/desk" }}
            className="inline-flex rounded-lg bg-paper px-6 py-3 text-sm font-semibold text-brand"
          >
            Join Mentorship →
          </Link>
          <Link
            to="/newsletter"
            className="inline-flex rounded-lg border border-paper/50 px-6 py-3 text-sm font-semibold text-paper"
          >
            Newsletter
          </Link>
        </div>
      </section>
    </Shell>
  );
}
