'use client';

import { useEffect, useRef } from 'react';
import { useEvents } from '@/context/EventContext';
import { toast } from 'sonner';

export default function EventNotifier() {
    const { events } = useEvents();
    const lastEventId = useRef<string | null>(null);

    useEffect(() => {
        if (events.length > 0) {
            const latestEvent = events[0];
            
            // Only notify if it's a new event we haven't seen in this session
            if (latestEvent.id !== lastEventId.current) {
                lastEventId.current = latestEvent.id;
                
                // Construct a user-friendly message based on event topics
                // Soroban events often have the first topic as the function name/event type
                const eventType = latestEvent.topic[0];
                
                if (eventType === 'stake') {
                    const staker = latestEvent.topic[1];
                    const amount = latestEvent.value.amount || latestEvent.value; 
                    toast.success(`New Stake Detected!`, {
                        description: `Account ${String(staker).slice(0, 6)}... staked ${(Number(amount) / 10000000).toFixed(2)} XLM`,
                        duration: 5000,
                    });
                } else if (eventType === 'claim') {
                    toast.info(`Rewards Claimed`, {
                        description: `A user has successfully claimed their staking rewards.`,
                        duration: 4000,
                    });
                } else if (eventType === 'unstake') {
                    toast.warning(`Unstaking Event`, {
                        description: `Liquidity has been withdrawn from a staking position.`,
                        duration: 4000,
                    });
                }
            }
        }
    }, [events]);

    return null; // This component doesn't render anything visually by itself
}
