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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";


const alarmFormSchema = z.object({
  hour: z.string().regex(/^(0?[1-9]|1[0-2])$/, {
    message: "Hour must be between 1 and 12.",
  }),
  minute: z.string().regex(/^[0-5][0-9]$/, {
    message: "Minute must be between 00 and 59.",
  }),
  period: z.enum(["AM", "PM"], { required_error: "Please select AM or PM."}),
  url: z.string().url({ message: "Please enter a valid Spotify URL." }).includes("spotify.com", { message: "URL must be from open.spotify.com" }),
});

type Alarm = {
  id: string;
  time: string; // Stored in 24-hour format
  displayTime: string; // Stored in 12-hour format with AM/PM
  url: string;
}

export default function SpotifyAlarmClock() {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [isSuggestionLoading, setSuggestionLoading] = useState(false);
  const [isSuggestionDialogOpen, setSuggestionDialogOpen] = useState(false);
  const [ringingAlarm, setRingingAlarm] = useState<Alarm | null>(null);
  const [isAlarmRingingDialogOpen, setAlarmRingingDialogOpen] = useState(false);
  const { toast } = useToast();
  const serviceWorkerRef = useRef<ServiceWorkerRegistration | null>(null);
  const audioRef = useRef<HTMLIFrameElement>(null);

  const form = useForm<z.infer<typeof alarmFormSchema>>({
    resolver: zodResolver(alarmFormSchema),
    defaultValues: {
      hour: "08",
      minute: "00",
      period: "AM",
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
            setRingingAlarm(payload.alarm);
            setAlarmRingingDialogOpen(true);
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
  
  useEffect(() => {
    if (isAlarmRingingDialogOpen && audioRef.current) {
        // Attempt to play, this might be blocked by browser policies but it's worth a try.
        audioRef.current.contentWindow?.postMessage({ command: 'play' }, '*');
    }
  }, [isAlarmRingingDialogOpen]);

  const sendToServiceWorker = (message: any) => {
    if (serviceWorkerRef.current && serviceWorkerRef.current.active) {
      serviceWorkerRef.current.active.postMessage(message);
    }
  }

  function onSubmit(data: z.infer<typeof alarmFormSchema>) {
    let hour = parseInt(data.hour, 10);
    const minute = data.minute;

    if (data.period === "PM" && hour !== 12) {
      hour += 12;
    } else if (data.period === "AM" && hour === 12) {
      hour = 0;
    }

    const time24 = `${String(hour).padStart(2, '0')}:${minute}`;

    const newAlarm: Alarm = { 
      id: new Date().toISOString(),
      time: time24,
      displayTime: `${String(data.hour).padStart(2, '0')}:${minute} ${data.period}`,
      url: data.url,
    };
    
    const newAlarms = [...alarms, newAlarm].sort((a,b) => a.time.localeCompare(b.time));
    setAlarms(newAlarms);
    sendToServiceWorker({ type: 'SET_ALARM', payload: { alarm: newAlarm } });
    toast({
      title: "Alarm Set!",
      description: `Your alarm for ${newAlarm.displayTime} is ready.`,
    });
    form.reset({hour: "08", minute: "00", period: "AM", url: ""});
  }

  const removeAlarm = (alarmId: string) => {
    const alarmToRemove = alarms.find(a => a.id === alarmId);
    if (!alarmToRemove) return;
    
    setAlarms(alarms.filter((a) => a.id !== alarmId));
    sendToServiceWorker({ type: 'REMOVE_ALARM', payload: { id: alarmId } });
     toast({
      title: "Alarm Removed",
      description: `The alarm for ${alarmToRemove.displayTime} has been removed.`,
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
  
  const stopAlarm = () => {
    setRingingAlarm(null);
    setAlarmRingingDialogOpen(false);
  };
  
  const getSpotifyEmbedUrl = (url: string) => {
    try {
      const spotifyUrl = new URL(url);
      const pathname = spotifyUrl.pathname;
      return `https://open.spotify.com/embed${pathname}?utm_source=generator&theme=0&autoplay=1`;
    } catch (e) {
      return "";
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
              <div className="flex items-end gap-2">
                 <FormField
                    control={form.control}
                    name="hour"
                    render={({ field }) => (
                      <FormItem className="flex-grow">
                        <FormLabel>Hour</FormLabel>
                        <FormControl>
                          <Input placeholder="HH" {...field} className="text-center font-mono text-lg h-12" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <span className="font-mono text-lg pb-3">:</span>
                   <FormField
                    control={form.control}
                    name="minute"
                    render={({ field }) => (
                      <FormItem className="flex-grow">
                        <FormLabel>Minute</FormLabel>
                        <FormControl>
                          <Input placeholder="MM" {...field} className="text-center font-mono text-lg h-12" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="period"
                    render={({ field }) => (
                      <FormItem>
                         <FormControl>
                          <RadioGroup
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                            className="flex gap-1"
                          >
                            <FormItem className="flex items-center space-x-2 space-y-0">
                                <Button type="button" variant={field.value === 'AM' ? 'default': 'outline'} size="sm" onClick={() => field.onChange('AM')} className="h-12 w-16">AM</Button>
                            </FormItem>
                             <FormItem className="flex items-center space-x-2 space-y-0">
                                <Button type="button" variant={field.value === 'PM' ? 'default': 'outline'} size="sm" onClick={() => field.onChange('PM')} className="h-12 w-16">PM</Button>
                            </FormItem>
                          </RadioGroup>
                        </FormControl>
                        <FormMessage className="absolute"/>
                      </FormItem>
                    )}
                  />
              </div>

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
                        <span className="font-mono font-bold text-lg">{alarm.displayTime}</span>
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
      
      <Dialog open={isAlarmRingingDialogOpen} onOpenChange={setAlarmRingingDialogOpen}>
        <DialogContent onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Alarm for {ringingAlarm?.displayTime}</DialogTitle>
             <DialogDescription>
              Time to wake up!
            </DialogDescription>
          </DialogHeader>
          {ringingAlarm && (
             <div className="my-4">
              <iframe
                ref={audioRef}
                src={getSpotifyEmbedUrl(ringingAlarm.url)}
                width="100%"
                height="352"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                className="rounded-xl"
              ></iframe>
            </div>
          )}
          <DialogFooter>
            <Button onClick={stopAlarm} className="w-full" size="lg">
              Stop Alarm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
