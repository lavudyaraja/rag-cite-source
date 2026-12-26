import Navbar from './Navbar';
import HeroSection from './HeroSection';
import FeaturesSection from './FeaturesSection';
import UnderTheHood from './UnderTheHood';
import TrySection from './TrySection';
import Footer from './Footer';

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main className="flex-1 overflow-x-clip">
        <HeroSection />
        <FeaturesSection />
        <UnderTheHood />
        <TrySection />
      </main>
      <Footer />
    </div>
  );
}
