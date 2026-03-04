import { appLinks } from "@/lib/ui/config";
import Link from "next/link";
import React from "react";

const Footer: React.FC = () => {
  return (
    <footer className="py-4">
      <div className="flex items-center justify-between max-w-6xl mx-auto">
        <p className="mb-2">
          &copy; {new Date().getFullYear()} Calculary. All rights reserved.
        </p>
        <div className="flex space-x-4">
          {appLinks.map((link) => (
            <Link key={link.href} href={link.href} className="hover:underline">
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
};

export default Footer;
