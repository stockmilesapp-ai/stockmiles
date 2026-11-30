import { ContactSection } from '@/features/home/components/ContactSection.tsx';
import { HomeCta } from '@/features/home/components/HomeCta.tsx';
import { HomeFooter } from '@/features/home/components/HomeFooter.tsx';

export function HomePage() {
  return (
    <>
      <main>
        <HomeCta />
        <ContactSection />
      </main>
      <HomeFooter />
    </>
  );
}
