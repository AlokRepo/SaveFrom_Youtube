'use client';

import { useState } from 'react';
import type { Format } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Download, Film, Music } from 'lucide-react';

interface MergerProps {
  videoFormats: Format[];
  audioFormats: Format[];
  onMerge: (options: { videoItag?: number; audioItag?: number }) => void;
}

export function Merger({ videoFormats, audioFormats, onMerge }: MergerProps) {
  const [selectedVideoItag, setSelectedVideoItag] = useState<number | undefined>();
  const [selectedAudioItag, setSelectedAudioItag] = useState<number | undefined>();

  const handleMerge = () => {
    if (selectedVideoItag && selectedAudioItag) {
      onMerge({ videoItag: selectedVideoItag, audioItag: selectedAudioItag });
    }
  };
  
  const FormatTable = ({
    formats,
    title,
    type,
    onSelect,
    selectedValue
  }: {
    formats: Format[],
    title: string,
    type: 'video' | 'audio',
    onSelect: (itag: number) => void,
    selectedValue?: number
  }) => (
    <Card className="flex-1">
        <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
                {type === 'video' ? <Film className="w-5 h-5" /> : <Music className="w-5 h-5" />}
                {title}
            </CardTitle>
            <CardDescription>Select one {type} stream.</CardDescription>
        </CardHeader>
        <CardContent>
            <RadioGroup value={selectedValue?.toString()} onValueChange={(val) => onSelect(parseInt(val))}>
                <div className="border rounded-lg max-h-60 overflow-y-auto">
                    <Table>
                        <TableHeader>
                        <TableRow>
                            <TableHead className="w-12"></TableHead>
                            <TableHead>Quality</TableHead>
                            <TableHead>Format</TableHead>
                            <TableHead>Size</TableHead>
                        </TableRow>
                        </TableHeader>
                        <TableBody>
                        {formats.map((format) => (
                            <TableRow key={format.id}>
                                <TableCell>
                                    <RadioGroupItem value={format.itag!.toString()} id={format.id} />
                                </TableCell>
                                <TableCell>{format.quality}</TableCell>
                                <TableCell>{format.container}</TableCell>
                                <TableCell>{format.size}</TableCell>
                            </TableRow>
                        ))}
                        </TableBody>
                    </Table>
                </div>
            </RadioGroup>
        </CardContent>
    </Card>
  )

  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-col md:flex-row gap-4">
        <FormatTable 
            formats={videoFormats}
            title="Video Streams"
            type="video"
            onSelect={setSelectedVideoItag}
            selectedValue={selectedVideoItag}
        />
        <FormatTable 
            formats={audioFormats}
            title="Audio Streams"
            type="audio"
            onSelect={setSelectedAudioItag}
            selectedValue={selectedAudioItag}
        />
      </div>
      <Button 
        className="w-full" 
        disabled={!selectedVideoItag || !selectedAudioItag} 
        onClick={handleMerge}
      >
        <Download className="mr-2 h-4 w-4" />
        Merge and Download
      </Button>
    </div>
  );
}
