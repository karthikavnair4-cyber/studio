"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useState, useEffect, useRef } from "react";
import {
  AlarmClock,
  Music,
  Trash2,
  AlertTriangle,
  Volume2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";


const alarmFormSchema = z.object({
  hour: z.string().regex(/^(0?[1-9]|1[0-2])$/, {
    message: "Hour must be between 1 and 12.",
  }),
  minute: z.string().regex(/^[0-5][0-9]$/, {
    message: "Minute must be between 00 and 59.",
  }),
  period: z.enum(["AM", "PM"], { required_error: "Please select AM or PM."}),
  volume: z.array(z.number().min(0).max(1)).min(1).max(1),
});

type Alarm = {
  id: string;
  time: string; // Stored in 24-hour format
  displayTime: string; // Stored in 12-hour format with AM/PM
  volume: number;
}

export default function AlarmClockComponent() {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [ringingAlarm, setRingingAlarm] = useState<Alarm | null>(null);
  const [isAlarmRingingDialogOpen, setAlarmRingingDialogOpen] = useState(false);
  const { toast } = useToast();
  const serviceWorkerRef = useRef<ServiceWorkerRegistration | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const form = useForm<z.infer<typeof alarmFormSchema>>({
    resolver: zodResolver(alarmFormSchema),
    defaultValues: {
      hour: "08",
      minute: "00",
      period: "AM",
      volume: [1],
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
    if (isAlarmRingingDialogOpen && audioRef.current && ringingAlarm) {
      audioRef.current.volume = ringingAlarm.volume;
      audioRef.current.play().catch(error => {
        console.error("Audio playback failed:", error);
      });
    } else if (!isAlarmRingingDialogOpen && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [isAlarmRingingDialogOpen, ringingAlarm]);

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
      volume: data.volume[0],
    };
    
    const newAlarms = [...alarms, newAlarm].sort((a,b) => a.time.localeCompare(b.time));
    setAlarms(newAlarms);
    sendToServiceWorker({ type: 'SET_ALARM', payload: { alarm: newAlarm } });
    toast({
      title: "Alarm Set!",
      description: `Your alarm for ${newAlarm.displayTime} is ready.`,
    });
    form.reset({hour: "08", minute: "00", period: "AM", volume: [1]});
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
  
  const stopAlarm = () => {
    setRingingAlarm(null);
    setAlarmRingingDialogOpen(false);
  };

  return (
    <>
       <audio ref={audioRef} src="https://ia902302.us.archive.org/14/items/Alarm-Clock-Sound-Effect-Ringtones/Alarm-Clock-Sound-Effect-Ringtones.mp3" loop />
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader className="text-center">
          <div className="flex justify-center items-center gap-2 mb-2">
            <Music className="w-8 h-8 text-primary" />
            <CardTitle className="text-3xl font-bold text-primary tracking-tight font-headline">
              KARTHI'S ALARM
            </CardTitle>
          </div>
          <CardDescription>
            for heavy sleepers
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isClient && (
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
                        <FormItem className="space-y-3">
                          <FormLabel>AM/PM</FormLabel>
                          <FormControl>
                            <RadioGroup
                              onValueChange={field.onChange}
                              defaultValue={field.value}
                              className="flex items-center space-x-2"
                            >
                              <FormItem className="flex items-center space-x-2 space-y-0">
                                <FormControl>
                                  <RadioGroupItem value="AM" id="am" />
                                </FormControl>
                                <FormLabel className="font-normal" htmlFor="am">AM</FormLabel>
                              </FormItem>
                              <FormItem className="flex items-center space-x-2 space-y-0">
                                <FormControl>
                                  <RadioGroupItem value="PM" id="pm" />
                                </FormControl>
                                <FormLabel className="font-normal" htmlFor="pm">PM</FormLabel>
                              </FormItem>
                            </RadioGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                </div>
                
                <FormField
                  control={form.control}
                  name="volume"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Volume</FormLabel>
                       <FormControl>
                          <div className="flex items-center gap-4">
                            <Volume2 className="w-6 h-6" />
                            <Slider
                              defaultValue={[1]}
                              max={1}
                              step={0.1}
                              onValueChange={field.onChange}
                              value={field.value}
                              className="flex-grow"
                            />
                          </div>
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
                </div>
              </form>
            </Form>
          )}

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
                         <span className="text-xs text-muted-foreground">Volume: {Math.round(alarm.volume * 100)}%</span>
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
      
      <Dialog open={isAlarmRingingDialogOpen} onOpenChange={setAlarmRingingDialogOpen}>
        <DialogContent onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Alarm for {ringingAlarm?.displayTime}</DialogTitle>
             <DialogDescription>
              Time to wake up!
            </DialogDescription>
          </DialogHeader>
          <div className="my-4 text-6xl text-center">
            ⏰
          </div>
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
