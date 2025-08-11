'use server';

import { getHelp } from '@/ai/flows/help';
import type { Format } from '@/types';
import { z } from 'zod';
import ytdl from '@distube/ytdl-core';
import ffmpeg from 'fluent-ffmpeg';
import { path as ffmpegPath } from '@ffmpeg-installer/ffmpeg';
import { Readable } from 'stream';
import { tmpdir } from 'os';
import { join } from 'path';
import { createWriteStream, unlink, createReadStream } from 'fs';

ffmpeg.setFfmpegPath(ffmpegPath);

const urlSchema = z.string().url({ message: 'Please enter a valid YouTube URL.' });

function formatBytes(bytes: number, decimals = 2): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

export async function fetchFormats(prevState: any, formData: FormData): Promise<{ formats: Format[] | null; error: string | null, url?: string, title?: string }> {
  const url = formData.get('url') as string;

  const validatedUrl = urlSchema.safeParse(url);
  if (!validatedUrl.success) {
    return { formats: null, error: validatedUrl.error.errors[0].message };
  }
  
  if (!ytdl.validateURL(url)) {
    return { formats: null, error: 'Please enter a valid YouTube URL.' };
  }

  try {
    const info = await ytdl.getInfo(url);
    
    const allFormats: Format[] = info.formats
      .filter(f => f.hasVideo || f.hasAudio)
      .map(f => {
        const quality = f.qualityLabel || (f.hasAudio ? `${f.audioBitrate}kbps` : 'Unknown');
        return {
          id: f.itag.toString(),
          itag: f.itag,
          quality: quality,
          container: f.container || 'unknown',
          size: f.contentLength ? formatBytes(parseInt(f.contentLength, 10)) : 'N/A',
          type: f.hasVideo ? 'video' : 'audio',
          hasAudio: f.hasAudio,
          hasVideo: f.hasVideo,
          url: f.url,
        };
      });
      
    const sortedFormats = allFormats.sort((a, b) => {
        if (a.type === 'video' && b.type === 'audio') return -1;
        if (a.type === 'audio' && b.type === 'video') return 1;
        if (a.type === 'video' && b.type === 'video') {
            return parseInt(b.quality) - parseInt(a.quality);
        }
        if (a.type === 'audio' && b.type === 'audio') {
            return parseInt(b.quality) - parseInt(a.quality);
        }
        return 0;
    });

    return { formats: sortedFormats, error: null, url, title: info.videoDetails.title };
  } catch (err: any) {
    return { formats: null, error: 'Failed to fetch formats for this video. It might be private, region-locked, or the URL is incorrect.' };
  }
}


async function downloadStream(stream: Readable, path: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const fileStream = createWriteStream(path);
    stream.pipe(fileStream);
    fileStream.on('finish', resolve);
    fileStream.on('error', reject);
  });
}

async function mergeStreams(videoPath: string, audioPath: string, outputPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const command = ffmpeg()
            .input(videoPath)
            .input(audioPath)
            .outputOptions('-map 0:v:0')
            .outputOptions('-map 1:a:0');

        if (outputPath.endsWith('.mp4')) {
            command
                .videoCodec('copy')
                .audioCodec('aac')
                .audioBitrate('192k')
                .outputOptions('-movflags +faststart');
        } else if (outputPath.endsWith('.webm')) {
            command
                .videoCodec('copy')
                .audioCodec('copy')
                .outputOptions('-shortest');
        } else {
            // Default to copy codecs if container is not mp4 or webm
             command
                .videoCodec('copy')
                .audioCodec('copy');
        }

        command
            .save(outputPath)
            .on('error', (err) => {
                reject(new Error(`ffmpeg error: ${err.message}`));
            })
            .on('end', () => {
                resolve();
            });
    });
}


export async function downloadFileAction(
    url: string,
    itag?: number,
    videoItag?: number,
    audioItag?: number
): Promise<{ success: boolean; data?: string; error?: string; filename?: string }> {
  if (!url || (!itag && (!videoItag || !audioItag))) {
    return { success: false, error: 'Invalid download parameters.' };
  }
  
  if (!ytdl.validateURL(url)) {
    return { success: false, error: 'Invalid YouTube URL.' };
  }
  
  try {
    const info = await ytdl.getInfo(url);
    const title = info.videoDetails.title.replace(/[^a-zA-Z0-9\s]/g, '');

    // Handle custom merge from Merger tab
    if (videoItag && audioItag) {
        const videoFormat = ytdl.chooseFormat(info.formats, { quality: videoItag });
        const audioFormat = ytdl.chooseFormat(info.formats, { quality: audioItag });

        if (!videoFormat || !audioFormat) {
            return { success: false, error: 'Selected video or audio format not found.' };
        }

        const tempDir = tmpdir();
        const videoPath = join(tempDir, `video_${Date.now()}.${videoFormat.container}`);
        const audioPath = join(tempDir, `audio_${Date.now()}.${audioFormat.container}`);
        const outputPath = join(tempDir, `output_${Date.now()}.${videoFormat.container}`);

        try {
            const videoStream = ytdl(url, { format: videoFormat });
            const audioStream = ytdl(url, { format: audioFormat });

            await Promise.all([
                downloadStream(videoStream, videoPath),
                downloadStream(audioStream, audioPath),
            ]);

            await mergeStreams(videoPath, audioPath, outputPath);

            const fileBuffer = await new Promise<Buffer>((resolve, reject) => {
                const chunks: Buffer[] = [];
                const fileReader = createReadStream(outputPath);
                fileReader.on('data', (chunk) => chunks.push(chunk as Buffer));
                fileReader.on('end', () => resolve(Buffer.concat(chunks)));
                fileReader.on('error', reject);
            });
            
            const data = `data:video/${videoFormat.container};base64,${fileBuffer.toString('base64')}`;
            const filename = `${title}.${videoFormat.container}`;
            return { success: true, data, filename };

        } finally {
            unlink(videoPath, ()=>{});
            unlink(audioPath, ()=>{});
            unlink(outputPath, ()=>{});
        }
    }


    // Handle standard download
    if (itag) {
        const format = ytdl.chooseFormat(info.formats, { quality: itag });
        
        if (!format) {
          return { success: false, error: 'Requested format not found.' };
        }
    
        // If format has both video and audio, download directly
        if (format.hasVideo && format.hasAudio) {
            const stream = ytdl(url, { format: format });
            const chunks: Buffer[] = [];
            for await (const chunk of stream) {
              chunks.push(chunk);
            }
            const buffer = Buffer.concat(chunks);
            const data = `data:${format.mimeType};base64,${buffer.toString('base64')}`;
            const filename = `${title}.${format.container}`;
            return { success: true, data, filename };
        }

        // If video only, find best audio and merge
        if (format.hasVideo && !format.hasAudio) {
            const audioFormat = ytdl.chooseFormat(info.formats, { quality: 'highestaudio' });
            if (!audioFormat) {
                return { success: false, error: 'No audio stream found to merge.' };
            }
            
            const tempDir = tmpdir();
            const videoPath = join(tempDir, `video_${Date.now()}.${format.container}`);
            const audioPath = join(tempDir, `audio_${Date.now()}.${audioFormat.container}`);
            const outputPath = join(tempDir, `output_${Date.now()}.${format.container}`);

            try {
                const videoStream = ytdl(url, { format });
                const audioStream = ytdl(url, { format: audioFormat });

                await Promise.all([
                    downloadStream(videoStream, videoPath),
                    downloadStream(audioStream, audioPath),
                ]);

                await mergeStreams(videoPath, audioPath, outputPath);

                const fileBuffer = await new Promise<Buffer>((resolve, reject) => {
                    const chunks: Buffer[] = [];
                    const fileReader = createReadStream(outputPath);
                    fileReader.on('data', (chunk) => chunks.push(chunk as Buffer));
                    fileReader.on('end', () => resolve(Buffer.concat(chunks)));
                    fileReader.on('error', reject);
                });
                
                const data = `data:video/${format.container};base64,${fileBuffer.toString('base64')}`;
                const filename = `${title}.${format.container}`;

                return { success: true, data, filename };

            } finally {
                // Cleanup temp files
                unlink(videoPath, ()=>{});
                unlink(audioPath, ()=>{});
                unlink(outputPath, ()=>{});
            }
        }
        
        // If audio only, download directly
        if (format.hasAudio && !format.hasVideo) {
          const stream = ytdl(url, { format: format });
          const chunks: Buffer[] = [];
          for await (const chunk of stream) {
            chunks.push(chunk);
          }
          const buffer = Buffer.concat(chunks);
          const data = `data:${format.mimeType};base64,${buffer.toString('base64')}`;
          const filename = `${title}.${format.container}`;
          return { success: true, data, filename };
        }
    }

    return { success: false, error: 'Unsupported format selection or parameters.' };

  } catch(err: any) {
    console.error('Download Error:', err);
    return { success: false, error: err.message || 'Failed to download the video.' };
  }
}


// The action was already calling the exported wrapper function, which is correct.
// Re-adding the wrapper function to the AI flow file and updating the action to call it.
export { getHelp };
