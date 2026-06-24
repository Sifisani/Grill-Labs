import React from 'react';
import { Logo } from '@ui/components/Logo';

interface PrivacyPolicyProps {
  onBack: () => void;
}

export const PrivacyPolicy: React.FC<PrivacyPolicyProps> = ({ onBack }) => {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 font-sans">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-30">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2 cursor-pointer" onClick={onBack}>
            <Logo className="w-8 h-8" />
            <span className="font-bold text-xl text-gray-900">Grill Labs</span>
          </div>
          <button 
            onClick={onBack}
            className="text-sm font-medium text-gray-500 hover:text-primary-600 transition-colors flex items-center gap-2"
          >
            <i className="fas fa-arrow-left"></i> Back to Home
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="container mx-auto px-4 py-12 max-w-4xl">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 md:p-12">
          <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-2">Privacy Policy</h1>
          <p className="text-gray-500 mb-8">Last Updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>

          <div className="space-y-8 text-base leading-relaxed">
            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">1. Introduction</h2>
              <p className="text-gray-600">
                Welcome to Grill Labs, developed by Egrogen Studios ("we," "our," or "us"). 
                We are committed to protecting your personal information and your right to privacy. 
                This policy explains how we collect, use, and safeguard your data when you use our inventory and sales management services.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">2. Information We Collect</h2>
              <p className="text-gray-600 mb-3">
                We collect information that you provide to us directly when registering for an account or using the application:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-gray-600">
                <li><strong>Account Data:</strong> Business name, owner name, email address, and phone number.</li>
                <li><strong>Operational Data:</strong> Inventory items, sales transactions, pricing, and staff user accounts.</li>
                <li><strong>Usage Data:</strong> Logs covering system activity, login times, and feature usage to improve performance.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">3. How We Use Your Information</h2>
              <p className="text-gray-600">
                We use the collected data for the following purposes:
              </p>
              <ul className="list-disc pl-5 mt-2 space-y-2 text-gray-600">
                <li>To provide and maintain the Grill Labs service.</li>
                <li>To generate analytics and business reports for your dashboard.</li>
                <li>To communicate with you regarding updates, security alerts, and support.</li>
                <li>To prevent fraud and ensure the security of our platform.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">4. Data Storage & Security</h2>
              <p className="text-gray-600">
                Your data is stored securely. We implement industry-standard security measures including encryption and secure access protocols to protect your information from unauthorized access, alteration, or destruction. 
                However, no method of transmission over the internet is 100% secure, and we cannot guarantee absolute security.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">5. Data Sharing</h2>
              <p className="text-gray-600">
                We do not sell your personal data. We may share information only in the following circumstances:
              </p>
              <ul className="list-disc pl-5 mt-2 space-y-2 text-gray-600">
                <li><strong>With Service Providers:</strong> Third-party vendors who assist with hosting or analytics (bound by confidentiality).</li>
                <li><strong>Legal Obligations:</strong> If required by law or to protect our rights and safety.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">6. Your Rights</h2>
              <p className="text-gray-600">
                You have the right to access, update, or delete your account information at any time via the application settings or by contacting support.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">7. Contact Us</h2>
              <p className="text-gray-600">
                If you have questions about this privacy policy, please contact us at:
              </p>
              <p className="font-medium text-primary-600 mt-2">support@egrogen.com</p>
            </section>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-gray-100 py-8 text-center text-sm text-gray-500">
        <p>&copy; {new Date().getFullYear()} EGROGEN STUDIOS. All rights reserved.</p>
      </footer>
    </div>
  );
};