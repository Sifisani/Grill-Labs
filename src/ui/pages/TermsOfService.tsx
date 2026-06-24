
import React from 'react';
import { Logo } from '@ui/components/Logo';

interface TermsOfServiceProps {
  onBack: () => void;
}

export const TermsOfService: React.FC<TermsOfServiceProps> = ({ onBack }) => {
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
          <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-2">Terms of Service</h1>
          <p className="text-gray-500 mb-8">Last Updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>

          <div className="space-y-8 text-base leading-relaxed">
            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">1. Acceptance of Terms</h2>
              <p className="text-gray-600">
                By accessing or using the Grill Labs application ("Service"), provided by Egrogen Studios ("we," "us," or "our"), you agree to be bound by these Terms of Service ("Terms"). If you do not agree to these Terms, you may not access or use the Service.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">2. Description of Service</h2>
              <p className="text-gray-600">
                Grill Labs is a cloud-based inventory and sales management platform designed for butcheries and retail meat businesses. The Service allows users to track stock by weight or unit, manage point-of-sale transactions, and view business analytics.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">3. User Accounts</h2>
              <p className="text-gray-600 mb-3">
                To use the Service, you must register for an account. You agree to:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-gray-600">
                <li>Provide accurate, current, and complete information during the registration process.</li>
                <li>Maintain the security of your password and accept all risks of unauthorized access to your account.</li>
                <li>Notify us immediately if you discover or suspect any security breaches related to the Service.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">4. Beta Program</h2>
              <p className="text-gray-600">
                The Service is currently in a Beta phase. By using the Beta version, you acknowledge that:
              </p>
              <ul className="list-disc pl-5 mt-2 space-y-2 text-gray-600">
                <li>The Service may contain bugs, errors, or inaccuracies.</li>
                <li>We are not liable for any data loss or service interruptions during this phase.</li>
                <li>The Beta service is provided "AS IS" and "AS AVAILABLE".</li>
                <li>We reserve the right to modify or discontinue features at any time without notice.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">5. Acceptable Use</h2>
              <p className="text-gray-600">
                You agree not to misuse the Service. Prohibited actions include:
              </p>
              <ul className="list-disc pl-5 mt-2 space-y-2 text-gray-600">
                <li>Using the Service for any illegal purpose or in violation of any local, state, or national law.</li>
                <li>Attempting to reverse engineer, decompile, or hack the Service.</li>
                <li>Interfering with or disrupting the integrity or performance of the Service.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">6. Subscription & Payment</h2>
              <p className="text-gray-600">
                Grill Labs is currently free to use during the Beta period. We reserve the right to introduce subscription fees in the future. You will be notified in advance of any pricing changes, and continued use of the Service after such changes constitutes your agreement to pay the applicable fees.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">7. Intellectual Property</h2>
              <p className="text-gray-600">
                The Service and its original content, features, and functionality are and will remain the exclusive property of Egrogen Studios and its licensors. You retain ownership of the data you upload to the Service.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">8. Termination</h2>
              <p className="text-gray-600">
                We may terminate or suspend your account immediately, without prior notice or liability, for any reason whatsoever, including without limitation if you breach the Terms. Upon termination, your right to use the Service will immediately cease.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">9. Limitation of Liability</h2>
              <p className="text-gray-600">
                In no event shall Egrogen Studios, nor its directors, employees, partners, agents, suppliers, or affiliates, be liable for any indirect, incidental, special, consequential or punitive damages, including without limitation, loss of profits, data, use, goodwill, or other intangible losses, resulting from your access to or use of or inability to access or use the Service.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">10. Changes to Terms</h2>
              <p className="text-gray-600">
                We reserve the right, at our sole discretion, to modify or replace these Terms at any time. If a revision is material, we will try to provide at least 30 days' notice prior to any new terms taking effect.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3">11. Contact Us</h2>
              <p className="text-gray-600">
                If you have any questions about these Terms, please contact us at:
              </p>
              <p className="font-medium text-primary-600 mt-2">legal@egrogen.com</p>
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
