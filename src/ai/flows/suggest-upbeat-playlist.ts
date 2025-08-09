'use server';
/**
 * @fileOverview An AI agent that suggests upbeat Spotify playlists.
 *
 * - suggestUpbeatPlaylist - A function that suggests upbeat Spotify playlists.
 * - SuggestUpbeatPlaylistInput - The input type for the suggestUpbeatPlaylist function.
 * - SuggestUpbeatPlaylistOutput - The return type for the suggestUpbeatPlaylist function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestUpbeatPlaylistInputSchema = z.object({
  mood: z
    .string()
    .default('happy')
    .describe('The mood for which to generate an upbeat playlist suggestion.'),
});
export type SuggestUpbeatPlaylistInput = z.infer<typeof SuggestUpbeatPlaylistInputSchema>;

const SuggestUpbeatPlaylistOutputSchema = z.object({
  playlistSuggestion: z
    .string()
    .describe('A suggestion for an upbeat Spotify playlist URL.'),
});
export type SuggestUpbeatPlaylistOutput = z.infer<typeof SuggestUpbeatPlaylistOutputSchema>;

export async function suggestUpbeatPlaylist(input: SuggestUpbeatPlaylistInput): Promise<SuggestUpbeatPlaylistOutput> {
  return suggestUpbeatPlaylistFlow(input);
}

const prompt = ai.definePrompt({
  name: 'suggestUpbeatPlaylistPrompt',
  input: {schema: SuggestUpbeatPlaylistInputSchema},
  output: {schema: SuggestUpbeatPlaylistOutputSchema},
  prompt: `Suggest an upbeat Spotify playlist URL for a {{{mood}}} mood. Make sure the playlist is very upbeat and will help the user wake up and feel energized. Do not include any conversational text. Just return the URL.`,
});

const suggestUpbeatPlaylistFlow = ai.defineFlow(
  {
    name: 'suggestUpbeatPlaylistFlow',
    inputSchema: SuggestUpbeatPlaylistInputSchema,
    outputSchema: SuggestUpbeatPlaylistOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
