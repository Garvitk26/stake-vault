'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { rpc, xdr, scValToNative } from '@stellar/stellar-sdk';

interface ContractEvent {
    id: string;
    type: string;
    contractId: string;
    topic: string[];
    value: any;
    ledgerSequence: number;
    timestamp: string;
}

interface EventContextType {
    events: ContractEvent[];
    isPolling: boolean;
    lastPolledSequence: number;
}

const EventContext = createContext<EventContextType | undefined>(undefined);

const RPC_URL = process.env.NEXT_PUBLIC_SOROBAN_RPC || 'https://soroban-testnet.stellar.org';
const CONTRACT_ID = process.env.NEXT_PUBLIC_STAKING_CONTRACT_ID || '';

export const EventProvider = ({ children }: { children: React.ReactNode }) => {
    const [events, setEvents] = useState<ContractEvent[]>([]);
    const [isPolling, setIsPolling] = useState(false);
    const [lastPolledSequence, setLastPolledSequence] = useState(0);

    const fetchEvents = useCallback(async () => {
        if (!CONTRACT_ID) return;
        
        const server = new rpc.Server(RPC_URL);
        
        try {
            const currentLedger = await server.getLatestLedger();
            const startLedger = lastPolledSequence || (currentLedger.sequence - 100);
            
            const response = await server.getEvents({
                startLedger: startLedger,
                filters: [{
                    type: 'contract',
                    contractIds: [CONTRACT_ID]
                }],
                limit: 10
            });

            if (response.events && response.events.length > 0) {
                const newEvents = response.events.map(e => {
                    const topics = e.topic.map(t => {
                        try {
                            return scValToNative(t);
                        } catch {
                            return t.toXDR('base64');
                        }
                    });

                    let value;
                    try {
                        value = scValToNative(e.value);
                    } catch {
                        value = e.value.toXDR('base64');
                    }

                    return {
                        id: e.id,
                        type: e.type,
                        contractId: e.contractId,
                        topic: topics,
                        value: value,
                        ledgerSequence: e.ledgerHash, // Note: response has ledger, not sequence directly sometimes
                        timestamp: new Date().toISOString()
                    };
                });

                // Filter out already known events by ID
                setEvents(prev => {
                    const existingIds = new Set(prev.map(ev => ev.id));
                    const filtered = newEvents.filter(ev => !existingIds.has(ev.id));
                    return [...filtered, ...prev].slice(0, 50); // Keep last 50
                });
            }
            
            setLastPolledSequence(currentLedger.sequence);
        } catch (err) {
            console.error('Error fetching events:', err);
        }
    }, [lastPolledSequence]);

    useEffect(() => {
        const interval = setInterval(fetchEvents, 10000); // Poll every 10 seconds
        return () => clearInterval(interval);
    }, [fetchEvents]);

    return (
        <EventContext.Provider value={{ events, isPolling, lastPolledSequence }}>
            {children}
        </EventContext.Provider>
    );
};

export const useEvents = () => {
    const context = useContext(EventContext);
    if (!context) {
        throw new Error('useEvents must be used within an EventProvider');
    }
    return context;
};
