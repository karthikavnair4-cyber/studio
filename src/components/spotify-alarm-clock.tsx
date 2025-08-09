"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useState, useEffect, useRef } from "react";
import {
  AlarmClock,
  Music,
  Trash2,
  Sparkles,
  Loader2,
  Copy,
  AlertTriangle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { suggestUpbeatPlaylist } from "@/ai/flows/suggest-upbeat-playlist";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose
} from "@/components/ui/dialog";
import { TimePicker } from "@/components/time-picker";


const alarmFormSchema = z.object({
  time: z.string().nonempty({ message: "Please set a time for the alarm." }),
  url: z.string().url({ message: "Please enter a valid Spotify URL." }).includes("spotify.com", { message: "URL must be from open.spotify.com" }),
});

type Alarm = z.infer<typeof alarmFormSchema> & { id: string };

export default function SpotifyAlarmClock() {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [isSuggestionLoading, setSuggestionLoading] = useState(false);
  const [isSuggestionDialogOpen, setSuggestionDialogOpen] = useState(false);
  const { toast } = useToast();
  const serviceWorkerRef = useRef<ServiceWorkerRegistration | null>(null);

  const form = useForm<z.infer<typeof alarmFormSchema>>({
    resolver: zodResolver(alarmFormSchema),
    defaultValues: {
      time: "08:00",
      url: "",
    },
  });

   useEffect(() => {
    const registerServiceWorker = async () => {
      if ('serviceWorker' in navigator) {
        try {
          const registration = await navigator.serviceWorker.register('/sw.js');
          serviceWorkerRef.current = registration;
          console.log('Service Worker registered successfully');
          
          // Request initial alarms from service worker
          registration.active?.postMessage({ type: 'GET_ALARMS' });

        } catch (error) {
          console.error('Service Worker registration failed:', error);
          toast({
            variant: "destructive",
            title: "Offline Mode Unavailable",
            description: "Could not set up background alarms. Alarms will only work if this page is open.",
          });
        }

        navigator.serviceWorker.addEventListener('message', event => {
          const { type, payload } = event.data;
          if (type === 'ALARM_TRIGGERED') {
             toast({
              title: "Alarm Ringing!",
              description: `Playing your song for the ${payload.alarm.time} alarm.`,
            });
            setAlarms(currentAlarms => currentAlarms.filter(a => a.id !== payload.alarm.id));
          }
          if (type === 'ALL_ALARMS') {
            setAlarms(payload.alarms);
          }
        });
      }
    };

    registerServiceWorker();
  }, [toast]);
  

  const sendToServiceWorker = (message: any) => {
    if (serviceWorkerRef.current && serviceWorkerRef.current.active) {
      serviceWorkerRef.current.active.postMessage(message);
    }
  }

  function onSubmit(data: z.infer<typeof alarmFormSchema>) {
    const newAlarm = { ...data, id: new Date().toISOString() };
    const newAlarms = [...alarms, newAlarm].sort((a,b) => a.time.localeCompare(b.time));
    setAlarms(newAlarms);
    sendToServiceWorker({ type: 'SET_ALARM', payload: { alarm: newAlarm } });
    toast({
      title: "Alarm Set!",
      description: `Your alarm for ${data.time} is ready.`,
    });
    form.reset();
  }

  const removeAlarm = (alarmId: string) => {
    setAlarms(alarms.filter((a) => a.id !== alarmId));
    sendToServiceWorker({ type: 'REMOVE_ALARM', payload: { id: alarmId } });
     toast({
      title: "Alarm Removed",
      description: `The alarm has been removed.`,
    });
  }
  
  const handleSuggestPlaylist = async () => {
    setSuggestionLoading(true);
    try {
      const result = await suggestUpbeatPlaylist({ mood: "energizing" });
      setSuggestion(result.playlistSuggestion);
      setSuggestionDialogOpen(true);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "AI Error",
        description: "Could not get a playlist suggestion. Please try again.",
      });
    } finally {
      setSuggestionLoading(false);
    }
  };

  const copySuggestionToClipboard = () => {
    if (suggestion) {
      navigator.clipboard.writeText(suggestion);
      toast({
        title: "Copied!",
        description: "Playlist URL copied to clipboard.",
      });
      form.setValue("url", suggestion);
      setSuggestionDialogOpen(false);
    }
  };


  return (
    <>
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader className="text-center">
          <div className="flex justify-center items-center gap-2 mb-2">
            <Music className="w-8 h-8 text-primary" />
            <CardTitle className="text-3xl font-bold text-primary tracking-tight font-headline">
              KARTHI'S ALARM
            </CardTitle>
          </div>
          <CardDescription>
            Wake up to your favorite Spotify tunes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                  control={form.control}
                  name="time"
                  render={({ field }) => (
                    <FormItem className="flex flex-col items-center">
                      <FormLabel className="text-center">Alarm Time</FormLabel>
                      <FormControl>
                        <TimePicker 
                          value={field.value} 
                          onChange={field.onChange} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              
              <FormField
                control={form.control}
                name="url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Spotify Song/Playlist URL</FormLabel>
                    <FormControl>
                      <Input placeholder="https://open.spotify.com/track/..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button type="submit" className="w-full h-12">
                  <AlarmClock className="mr-2 h-4 w-4" />
                  Add Alarm
                </Button>
                <Button type="button" variant="outline" onClick={handleSuggestPlaylist} disabled={isSuggestionLoading} className="w-full h-12">
                  {isSuggestionLoading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="mr-2 h-4 w-4" />
                  )}
                  Suggest a Playlist
                </Button>
              </div>
            </form>
          </Form>

          {alarms.length > 0 && (
            <div className="mt-8">
              <Separator />
              <h3 className="text-lg font-semibold my-4 text-center">Active Alarms</h3>
              <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
                {alarms.map((alarm) => (
                  <div key={alarm.id} className="flex items-center justify-between p-3 bg-secondary rounded-lg">
                    <div className="flex items-center gap-4 min-w-0">
                      <AlarmClock className="w-5 h-5 text-primary shrink-0" />
                      <div className="flex flex-col min-w-0">
                        <span className="font-mono font-bold text-lg">{alarm.time}</span>
                        <a href={alarm.url} target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground truncate hover:underline">
                          {alarm.url}
                        </a>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => removeAlarm(alarm.id)}>
                      <Trash2 className="w-5 h-5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Alert className="mt-6">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Heads Up!</AlertTitle>
            <AlertDescription>
              Your alarms will now work even if this page is closed. Your browser may ask for permission to show notifications. Please allow it.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
      
      <Dialog open={isSuggestionDialogOpen} onOpenChange={setSuggestionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upbeat Playlist Suggestion</DialogTitle>
            <DialogDescription>
              Here's an energizing playlist to help you wake up. Copy it and paste it in the URL field.
            </DialogDescription>
          </DialogHeader>
          <div className="p-4 bg-secondary rounded-md text-sm break-words my-4">
            {suggestion}
          </div>
          <DialogFooter className="sm:justify-end gap-2">
             <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Close
                </Button>
            </DialogClose>
            <Button onClick={copySuggestionToClipboard}>
              <Copy className="mr-2 h-4 w-4" />
              Copy and Use
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
