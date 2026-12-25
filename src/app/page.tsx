import Backdrop from "@/components/chrome/Backdrop";
import Stage from "@/components/stage/Stage";
import Letterbox from "@/components/chrome/Letterbox";
import Loader from "@/components/intro/Loader";
import Effects from "@/components/chrome/Effects";
import Hero from "@/components/hero/Hero";
import About from "@/components/about/About";
import Timeline from "@/components/timeline/Timeline";
import Work from "@/components/work/Work";
import Skills from "@/components/skills/Skills";
import Contact from "@/components/contact/Contact";
import Cursor from "@/components/ui/Cursor";

export default function Page() {
  return (
    <>
      <Backdrop />
      <Stage />
      <main>
        {/* #top marks the page top. Not on the hero: once pinned, the hero
            reports where its pin ends, so smooth scroll would stop short */}
        <div id="top" />
        <Hero />
        <About />
        <Timeline />
        <Work />
        <Skills />
        <Contact />
      </main>
      <div className="vignette" aria-hidden="true" />
      <Letterbox />
      <Loader />
      <Effects />
      <div className="grain" aria-hidden="true" />
      <Cursor />
    </>
  );
}
