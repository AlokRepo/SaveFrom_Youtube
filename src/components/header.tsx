import { Button } from '@/components/ui/button';
import { HelpCircle, Youtube } from 'lucide-react';

type HeaderProps = {
  onHelpClick: () => void;
};

export function Header({ onHelpClick }: HeaderProps) {
  return (
    <header className="py-4 px-4 md:px-8 flex justify-between items-center bg-card border-b">
      <a href="/" className="flex items-center gap-3">
        <Youtube className="w-8 h-8 text-primary" />
        <h1 className="text-2xl md:text-3xl font-bold font-headline text-primary">TubeSiphon</h1>
      </a>
      <Button variant="ghost" size="icon" onClick={onHelpClick} aria-label="Help">
        <HelpCircle className="w-6 h-6 text-primary" />
      </Button>
    </header>
  );
}
