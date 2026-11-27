"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

interface UpiQrProps {
  amount: number; // paise
  orderId: string;
  merchantUpi?: string;
  merchantName?: string;
}

export default function UpiQr({
  amount,
  orderId,
  merchantUpi = "merchant@upi",
  merchantName = "qordrz Shop",
}: UpiQrProps) {
  const [qrUrl, setQrUrl] = useState<string>("");

  useEffect(() => {
    const rupees = (amount / 100).toFixed(2);
    const upiUrl = `upi://pay?pa=${merchantUpi}&pn=${encodeURIComponent(merchantName)}&am=${rupees}&cu=INR&tn=Order-${orderId.slice(0, 8)}`;

    QRCode.toDataURL(upiUrl, {
      width: 256,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    }).then(setQrUrl);
  }, [amount, orderId, merchantUpi, merchantName]);

  return (
    <div className="flex flex-col items-center gap-3">
      {qrUrl ? (
        <img
          src={qrUrl}
          alt="UPI QR Code"
          className="w-48 h-48 rounded-lg border border-slate-200"
        />
      ) : (
        <div className="w-48 h-48 bg-slate-100 rounded-lg animate-pulse" />
      )}
      <p className="text-sm text-slate-500 text-center">
        Scan with any UPI app to pay
      </p>
    </div>
  );
}
