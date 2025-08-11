'use client';

import { useState, useEffect, useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { fetchFormats, downloadFileAction } from '@/app/actions';
import type { Format } from '@/types';

import { Header } from '@/components/header';
import { HelpDrawer } from '@/components/help-drawer';
import { Merger } from '@/components/merger';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Download, Film, Loader2, Music, AlertCircle, X, CheckCircle, Youtube, PlayCircle, Volume2, Blend, ServerCrash } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Image from 'next/image';

const initialState = {
  formats: null,
  error: null,
  url: undefined,
  title: undefined
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full md:w-auto bg-accent hover:bg-accent/90 text-accent-foreground">
      {pending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Fetching...
        </>
      ) : (
        'Fetch Formats'
      )}
    </Button>
  );
}

export default function Home() {
  const [state, formAction] = useActionState(fetchFormats, initialState);
  const [downloadingFormat, setDownloadingFormat] = useState<Format | null>(null);
  const [progress, setProgress] = useState(0);
  const [isHelpOpen, setHelpOpen] = useState(false);
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'merging' | 'complete' | 'error'>('idle');
  const [previewFormat, setPreviewFormat] = useState<Format | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    let interval: NodeJS.Timeout | undefined;
    if ((downloadState === 'downloading' || downloadState === 'merging') && progress < 100) {
      interval = setInterval(() => {
        setProgress((prev) => {
          const randomIncrement = downloadState === 'downloading' ? Math.random() * 5 : Math.random() * 10;
          const nextVal = prev + randomIncrement;
          if (nextVal >= 98) {
             clearInterval(interval!);
             return 98;
          }
          return nextVal;
        });
      }, 400);
    } else if (downloadState === 'complete') {
        setProgress(100);
    }
    return () => clearInterval(interval);
  }, [downloadState, progress]);
  
  const triggerBrowserDownload = (data: string, fileName: string) => {
    const a = document.createElement('a');
    a.href = data;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setDownloadState('complete');
  };

  const handleDownload = async ({ itag, videoItag, audioItag }: { itag?: number, videoItag?: number, audioItag?: number }) => {
    if (!state.url) {
        toast({ variant: 'destructive', title: 'Download Failed', description: 'Missing video URL.' });
        return;
    }
    
    const formatInfo = state.formats?.find(f => f.itag === (itag || videoItag)) ?? null;
    setDownloadingFormat(formatInfo);
    setProgress(0);

    const needsMerging = (videoItag && audioItag) || (formatInfo?.hasVideo && !formatInfo?.hasAudio);

    setDownloadState('downloading');
    
    // Simulate merging step
    if (needsMerging) {
      setTimeout(() => {
          if (downloadState === 'downloading') {
            setProgress(0); // Reset progress for merging stage
            setDownloadState('merging');
          }
      }, 5000 + Math.random() * 2000); // Simulate download time
    }
    
    const result = await downloadFileAction(state.url, itag, videoItag, audioItag);

    if (result.success && result.data && result.filename) {
      triggerBrowserDownload(result.data, result.filename);
    } else {
      setDownloadState('error');
    }
  };

  const handlePreview = (format: Format) => {
    setPreviewFormat(format);
  };
  
  const resetState = () => {
    setDownloadingFormat(null);
    setDownloadState('idle');
    setProgress(0);
  }

  const resetForm = () => {
    window.location.reload();
  }

  const videoFormats = state.formats?.filter(f => f.hasVideo) ?? [];
  const audioFormats = state.formats?.filter(f => !f.hasVideo && f.hasAudio) ?? [];


  return (
    <div className="min-h-screen bg-background text-foreground font-body">
      <Header onHelpClick={() => setHelpOpen(true)} />
      <main className="container mx-auto p-4 md:p-8 max-w-4xl">
        <div className="space-y-8">
          {!state.formats && downloadState === 'idle' && (
            <Card className="shadow-lg border-primary/20">
              <CardHeader>
                <CardTitle className="font-headline text-2xl">YouTube Video Downloader</CardTitle>
                <CardDescription>Enter a YouTube URL to see available download formats.</CardDescription>
              </CardHeader>
              <CardContent>
                <form action={formAction} className="flex flex-col md:flex-row gap-2">
                  <Input name="url" type="url" placeholder="https://www.youtube.com/watch?v=..." required className="flex-grow" />
                  <SubmitButton />
                </form>
              </CardContent>
            </Card>
          )}

          {state.error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}

          {state.formats && downloadState === 'idle' && (
            <Card className="shadow-lg border-primary/20">
              <CardHeader>
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="w-full md:w-1/3 aspect-video relative rounded-md overflow-hidden">
                    <Image src={`https://i.ytimg.com/vi/${new URL(state.url!).searchParams.get('v')}/hqdefault.jpg`} alt={state.title!} layout="fill" objectFit="cover" />
                  </div>
                  <div className="w-full md:w-2/3">
                    <CardTitle className="font-headline text-xl">{state.title}</CardTitle>
                    <CardDescription className="mt-2">Select a format or use the merger to begin the download.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="combined" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="combined">Downloads</TabsTrigger>
                    <TabsTrigger value="merger">Merger</TabsTrigger>
                  </TabsList>
                  <TabsContent value="combined">
                    <div className="border rounded-lg overflow-hidden mt-4">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Type</TableHead>
                            <TableHead>Quality</TableHead>
                            <TableHead>Format</TableHead>
                            <TableHead>Size</TableHead>
                            <TableHead className="text-right">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {state.formats.map((format, index) => (
                            <TableRow key={`${format.id}-${index}`}>
                              <TableCell className="font-medium">
                                <div className="flex items-center gap-2">
                                  {format.hasVideo ? <Film className="w-4 h-4 text-muted-foreground" /> : <Music className="w-4 h-4 text-muted-foreground" />}
                                  <span>{format.hasVideo ? 'Video' : 'Audio'}</span>
                                  {format.hasAudio && <Volume2 className="w-4 h-4 text-muted-foreground" />}
                                </div>
                              </TableCell>
                              <TableCell>{format.quality}</TableCell>
                              <TableCell>{format.container}</TableCell>
                              <TableCell>{format.size}</TableCell>
                              <TableCell className="text-right space-x-2">
                                <Dialog onOpenChange={(isOpen) => !isOpen && setPreviewFormat(null)}>
                                    <DialogTrigger asChild>
                                        <Button size="sm" variant="outline" onClick={() => handlePreview(format)} disabled={!format.url}>
                                          <PlayCircle className="mr-2 h-4 w-4" />
                                          Preview
                                        </Button>
                                    </DialogTrigger>
                                    {previewFormat && previewFormat.id === format.id && (
                                        <DialogContent className="max-w-4xl">
                                            <DialogHeader>
                                                <DialogTitle>Preview: {state.title} ({previewFormat.quality})</DialogTitle>
                                            </DialogHeader>
                                            <div className="aspect-video bg-black rounded-lg overflow-hidden">
                                                {previewFormat.hasVideo ? (
                                                    <video src={previewFormat.url} controls autoPlay className="w-full h-full" />
                                                ) : (
                                                    <audio src={previewFormat.url} controls autoPlay className="w-full" />
                                                )}
                                            </div>
                                            {previewFormat.hasVideo && !previewFormat.hasAudio && (
                                              <Alert>
                                                  <AlertCircle className="h-4 w-4" />
                                                  <AlertTitle>No Audio in Preview</AlertTitle>
                                                  <AlertDescription>
                                                      This video preview does not contain audio. The final downloaded file will be merged with the best audio track available.
                                                  </AlertDescription>
                                              </Alert>
                                            )}
                                        </DialogContent>
                                    )}
                                </Dialog>
                                <Button size="sm" onClick={() => handleDownload({ itag: format.itag })}>
                                  <Download className="mr-2 h-4 w-4" />
                                  Download
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </TabsContent>
                  <TabsContent value="merger">
                    <Merger 
                      videoFormats={videoFormats}
                      audioFormats={audioFormats}
                      onMerge={handleDownload}
                    />
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          )}

          <Dialog open={downloadState !== 'idle'} onOpenChange={(isOpen) => !isOpen && resetState()}>
              <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
                  <DialogHeader>
                      <DialogTitle className="font-headline text-lg">
                          {downloadState === 'downloading' && 'Downloading Video'}
                          {downloadState === 'merging' && 'Merging Files'}
                          {downloadState === 'complete' && 'Download Complete'}
                          {downloadState === 'error' && 'Download Failed'}
                      </DialogTitle>
                  </DialogHeader>
                  <div className="flex flex-col items-center justify-center p-8 text-center space-y-4">
                      {downloadState === 'downloading' && (
                          <>
                              <Loader2 className="w-16 h-16 text-accent animate-spin" />
                              <p className="text-muted-foreground">Your download is in progress. Please wait...</p>
                              <Progress value={progress} className="w-full [&>div]:bg-accent" />
                              <p className="text-sm text-muted-foreground">{Math.round(progress)}%</p>
                          </>
                      )}
                      {downloadState === 'merging' && (
                          <>
                              <Blend className="w-16 h-16 text-accent animate-pulse" />
                              <p className="text-muted-foreground">Merging video and audio streams...</p>
                              <Progress value={progress} className="w-full [&>div]:bg-accent" />
                              <p className="text-sm text-muted-foreground">{Math.round(progress)}%</p>
                          </>
                      )}
                      {downloadState === 'complete' && (
                          <>
                              <CheckCircle className="w-16 h-16 text-green-500" />
                              <p className="text-muted-foreground">Your file has been successfully downloaded.</p>
                              <Button onClick={resetForm} className="w-full">Download Another Video</Button>
                          </>
                      )}
                      {downloadState === 'error' && (
                          <>
                              <ServerCrash className="w-16 h-16 text-destructive" />
                              <p className="text-muted-foreground">Something went wrong. Please try another format or URL.</p>
                              <Button onClick={resetState} variant="outline" className="w-full">Try Again</Button>
                          </>
                      )}
                  </div>
              </DialogContent>
          </Dialog>

        </div>
      </main>
      <HelpDrawer isOpen={isHelpOpen} onOpenChange={setHelpOpen} />
    </div>
  );
}
