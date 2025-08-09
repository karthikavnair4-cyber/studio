"use client"

import * as React from "react"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel"
import { cn } from "@/lib/utils"

interface TimePickerProps {
  value: string;
  onChange: (value: string) => void;
}

const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

export function TimePicker({ value, onChange }: TimePickerProps) {
  const [hourApi, setHourApi] = React.useState<CarouselApi>()
  const [minuteApi, setMinuteApi] = React.useState<CarouselApi>()

  const [selectedHour, selectedMinute] = value.split(':').map(v => v.padStart(2, '0'));

  React.useEffect(() => {
    if (!hourApi || !minuteApi) return;
    
    const initialHourIndex = hours.indexOf(selectedHour);
    if(initialHourIndex !== -1) hourApi.scrollTo(initialHourIndex, true);
    
    const initialMinuteIndex = minutes.indexOf(selectedMinute);
    if(initialMinuteIndex !== -1) minuteApi.scrollTo(initialMinuteIndex, true);

    const onHourSelect = () => {
      const newHour = hours[hourApi.selectedScrollSnap()];
      onChange(`${newHour}:${selectedMinute}`);
    };
    const onMinuteSelect = () => {
      const newMinute = minutes[minuteApi.selectedScrollSnap()];
      onChange(`${selectedHour}:${newMinute}`);
    };

    hourApi.on("select", onHourSelect);
    minuteApi.on("select", onMinuteSelect);
    
    return () => {
      hourApi.off("select", onHourSelect);
      minuteApi.off("select", onMinuteSelect);
    };
  }, [hourApi, minuteApi, selectedHour, selectedMinute, onChange]);

  const renderCarouselItems = (items: string[], selectedValue: string) =>
    items.map((item) => (
      <CarouselItem key={item}>
        <div className="flex items-center justify-center h-10">
          <span className={cn(
            "text-2xl font-mono transition-all",
            item === selectedValue ? "text-primary font-bold text-3xl" : "text-muted-foreground"
          )}>
            {item}
          </span>
        </div>
      </CarouselItem>
    ));

  return (
    <div className="flex items-center justify-center gap-2">
      <Carousel
        setApi={setHourApi}
        opts={{
          align: "start",
          loop: true,
        }}
        orientation="vertical"
        className="w-24 h-40"
      >
        <CarouselContent className="-mt-1 h-40">
          {renderCarouselItems(hours, selectedHour)}
        </CarouselContent>
      </Carousel>
      <span className="text-3xl font-bold text-primary pb-2">:</span>
      <Carousel
        setApi={setMinuteApi}
        opts={{
          align: "start",
          loop: true,
        }}
        orientation="vertical"
        className="w-24 h-40"
      >
        <CarouselContent className="-mt-1 h-40">
          {renderCarouselItems(minutes, selectedMinute)}
        </CarouselContent>
      </Carousel>
    </div>
  );
}
