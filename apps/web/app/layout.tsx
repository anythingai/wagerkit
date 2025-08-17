import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'WagerKit - Omnichain Betting Platform',
  description: 'Omnichain Betting Platform with LayerZero & Chainlink CCIP',
  keywords: 'betting, omnichain, LayerZero, CCIP, Chainlink, blockchain, wagerkit',
  authors: [{ name: 'Anything.ai' }],
  openGraph: {
    title: 'WagerKit - Omnichain Betting Platform',
    description: 'Omnichain Betting Platform with LayerZero & Chainlink CCIP',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="h-full">
      <body className={`${inter.className} h-full`}>
        <div id="root" className="min-h-full bg-gray-50">
          {children}
        </div>
      </body>
    </html>
  )
}