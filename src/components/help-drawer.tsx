'use client';

import { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { getHelp } from '@/app/actions';
import { Loader2 } from 'lucide-react';

type HelpDrawerProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export function HelpDrawer({ isOpen, onOpenChange }: HelpDrawerProps) {
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleHelpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setIsLoading(true);
    setResponse('');
    const helpText = await getHelp(query);
    setResponse(helpText);
    setIsLoading(false);
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="bg-background">
        <SheetHeader>
          <SheetTitle className="font-headline">Contextual Help</SheetTitle>
          <SheetDescription className="font-body">
            Having trouble? Ask a question about download issues, and our AI assistant will try to help.
          </SheetDescription>
        </SheetHeader>
        <div className="py-4 space-y-4">
          <form onSubmit={handleHelpSubmit} className="space-y-2">
            <Input
              placeholder="e.g., 'Why does the download fail?'"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={isLoading}
            />
            <Button type="submit" className="w-full bg-accent hover:bg-accent/90 text-accent-foreground" disabled={isLoading || !query.trim()}>
              {isLoading ? <Loader2 className="animate-spin" /> : 'Ask for Help'}
            </Button>
          </form>
          {isLoading && !response && (
            <div className="p-4 rounded-md border bg-card text-sm flex justify-center items-center">
                <Loader2 className="animate-spin text-primary" />
            </div>
          )}
          {response && (
            <div className="p-4 rounded-md border bg-card text-sm whitespace-pre-wrap font-body">
              {response}
            </div>
          )}
        </div>
        <SheetFooter>
            <p className="text-xs text-muted-foreground text-center w-full">
                TubeSiphon uses generative AI to provide assistance. Responses may not always be accurate.
            </p>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
