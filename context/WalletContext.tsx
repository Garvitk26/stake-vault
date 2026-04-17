'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { 
    StellarWalletsKit, 
    Networks, 
} from '@creit.tech/stellar-wallets-kit';
import { FreighterModule } from '@creit.tech/stellar-wallets-kit/modules/freighter';
import { xBullModule } from '@creit.tech/stellar-wallets-kit/modules/xbull';
import { AlbedoModule } from '@creit.tech/stellar-wallets-kit/modules/albedo';
import { HanaModule } from '@creit.tech/stellar-wallets-kit/modules/hana';

interface WalletContextType {
    address: string;
    isConnected: boolean;
    isConnecting: boolean;
    error: string | null;
    connect: () => Promise<void>;
    disconnect: () => void;
    publicKey: string;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export const WalletProvider = ({ children }: { children: React.ReactNode }) => {
    const [address, setAddress] = useState<string>('');
    const [isConnected, setIsConnected] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [kitReady, setKitReady] = useState(false);

    useEffect(() => {
        // Initialize the static kit with wallet modules
        StellarWalletsKit.init({
            modules: [
                new FreighterModule(),
                new xBullModule(),
                new AlbedoModule(),
                new HanaModule(),
            ],
            network: Networks.TESTNET,
        });
        setKitReady(true);

        // Auto-connect if address exists in localStorage
        const savedAddress = localStorage.getItem('stellar_address');
        if (savedAddress) {
            setAddress(savedAddress);
            setIsConnected(true);
        }
    }, []);

    const connect = useCallback(async () => {
        if (!kitReady) return;
        
        setIsConnecting(true);
        setError(null);
        
        try {
            // Use the built-in auth modal to let users pick their wallet
            const { address: userAddress } = await StellarWalletsKit.authModal();
            setAddress(userAddress);
            setIsConnected(true);
            localStorage.setItem('stellar_address', userAddress);
        } catch (err: any) {
            console.error('Wallet connection error:', err);
            const msg = err?.message || String(err);
            if (msg.includes('closed the modal') || msg.includes('User rejected')) {
                setError('Connection cancelled by user');
            } else if (msg.includes('not found') || msg.includes('not connected')) {
                setError('Wallet extension not found. Please install a Stellar wallet.');
            } else {
                setError(msg || 'Failed to connect wallet');
            }
        } finally {
            setIsConnecting(false);
        }
    }, [kitReady]);

    const disconnect = useCallback(() => {
        setAddress('');
        setIsConnected(false);
        StellarWalletsKit.disconnect();
        localStorage.removeItem('stellar_address');
        localStorage.removeItem('connected_wallet');
    }, []);

    return (
        <WalletContext.Provider 
            value={{ 
                address, 
                isConnected, 
                isConnecting, 
                error, 
                connect, 
                disconnect,
                publicKey: address 
            }}
        >
            {children}
        </WalletContext.Provider>
    );
};

export const useWallet = () => {
    const context = useContext(WalletContext);
    if (!context) {
        throw new Error('useWallet must be used within a WalletProvider');
    }
    return context;
};

