'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { 
    StellarWalletsKit, 
    WalletNetwork, 
    SupportedWallet, 
    IBrowserWallet 
} from '@creit.tech/stellar-wallets-kit';

interface WalletContextType {
    address: string;
    walletKit: StellarWalletsKit | null;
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
    const [walletKit, setWalletKit] = useState<StellarWalletsKit | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        // Initialize the kit with multiple wallets
        const kit = new StellarWalletsKit({
            network: WalletNetwork.TESTNET,
            allowedWallets: [
                SupportedWallet.FREIGHTER,
                SupportedWallet.ALBEDO,
                SupportedWallet.XBULL,
                SupportedWallet.HANA,
            ],
        });
        setWalletKit(kit);

        // Auto-connect if address exists in localStorage
        const savedAddress = localStorage.getItem('stellar_address');
        if (savedAddress) {
            setAddress(savedAddress);
            setIsConnected(true);
        }
    }, []);

    const connect = useCallback(async () => {
        if (!walletKit) return;
        
        setIsConnecting(true);
        setError(null);
        
        try {
            const { address: userAddress } = await walletKit.getAddress();
            setAddress(userAddress);
            setIsConnected(true);
            localStorage.setItem('stellar_address', userAddress);
            localStorage.setItem('connected_wallet', walletKit.selectedWallet || '');
        } catch (err: any) {
            console.error('Wallet connection error:', err);
            if (err.message?.includes('User rejected')) {
                setError('Connection rejected by user');
            } else if (err.message?.includes('not found')) {
                setError('Extension not found. Please install a Stellar wallet.');
            } else {
                setError(err.message || 'Failed to connect wallet');
            }
        } finally {
            setIsConnecting(false);
        }
    }, [walletKit]);

    const disconnect = useCallback(() => {
        setAddress('');
        setIsConnected(false);
        localStorage.removeItem('stellar_address');
        localStorage.removeItem('connected_wallet');
    }, []);

    return (
        <WalletContext.Provider 
            value={{ 
                address, 
                walletKit, 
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
