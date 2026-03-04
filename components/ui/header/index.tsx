import { appLinks } from "@/lib/ui/config";
import Link from "next/link";
import React from "react";

const Header: React.FC = () => {
  return (
    <header className="">
      <div className="flex justify-between items-center max-w-6xl mx-auto py-4 px-6">
        <div className="text-xl font-bold uppercase">Calculary</div>
        <nav className="flex space-x-4 items-center">
          {appLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="hover:text-gray-400"
            >
              {link.label}
            </Link>
          ))}
          <div className="size-7 rounded-full border border-gray-300 flex items-center justify-center p-[2px]">
            <div className="size-full rounded-full flex items-center justify-center bg-gray-300 ">
              <span className="text-white text-xs">S</span>
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
};

export default Header;
