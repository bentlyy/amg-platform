import Script from "next/script";
import "./portfolio.css";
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
      <Script src="/portfolio.js" strategy="afterInteractive" />
    </div>
  );
}
