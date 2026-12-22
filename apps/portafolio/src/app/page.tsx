import "./portfolio.css";
import { homeSchema, publicMetadata } from "@/lib/seo";
import JsonLd from "@/components/portfolio/JsonLd";

export const metadata = publicMetadata(
  "Alejandro Muñoz Garay | Ingeniero Civil en Informática y Full Stack Developer",
  "Portafolio profesional de Alejandro Muñoz Garay en Chile: desarrollo de software, sistemas SaaS, arquitectura, IoT y proyectos de AMG.",
  "/",
);
import SiteHeader from "@/components/portfolio/SiteHeader";
import HeroSection from "@/components/portfolio/HeroSection";
import ProjectsSection from "@/components/portfolio/ProjectsSection";
import ProfileSection from "@/components/portfolio/ProfileSection";
import OpenSourceSection from "@/components/portfolio/OpenSourceSection";
import ContactSection from "@/components/portfolio/ContactSection";
import PortfolioFooter from "@/components/portfolio/PortfolioFooter";
import ProjectDialog from "@/components/portfolio/ProjectDialog";

export default function Home() {
  return (
    <div className="portfolio-root">
      <JsonLd data={homeSchema()} />
      <SiteHeader />
      <main>
        <HeroSection />
        <ProjectsSection />
        <ProfileSection />
        <OpenSourceSection />
        <ContactSection />
      </main>
      <PortfolioFooter />
      <ProjectDialog />
    </div>
  );
}
