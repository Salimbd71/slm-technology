import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send
} from 'lucide-react';
import { Lang } from '../types';

export type InquiryType = 'app' | 'website' | 'both' | 'other';

interface DeveloperSectionProps {
  lang: Lang;
  expanded: boolean;
  onToggleExpanded: () => void;
  inquiryType: InquiryType;
  onChangeInquiryType: (t: InquiryType) => void;
  presetNote: string;
}

export const DeveloperSection: React.FC<DeveloperSectionProps> = ({
  lang,
  expanded,
  onToggleExpanded,
  inquiryType,
  onChangeInquiryType,
  presetNote
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; message?: string }>({});
  const [submitted, setSubmitted] = useState(false);

  React.useEffect(() => {
    if (presetNote) {
      setMessage(presetNote);
      setSubmitted(false);
    }
  }, [presetNote]);

  const serviceLabels: Record<InquiryType, { bn: string; en: string }> = {
    app: { bn: 'অ্যান্ড্রয়েড অ্যাপ', en: 'Android App' },
    website: { bn: 'ওয়েবসাইট', en: 'Website' },
    both: { bn: 'অ্যাপ + ওয়েবসাইট', en: 'App + Website' },
    other: { bn: 'সাধারণ পরামর্শ', en: 'Consultation' }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErr: { name?: string; email?: string; message?: string } = {};
    if (!name.trim()) {
      nextErr.name = lang === 'en' ? 'Please enter your full name.' : 'অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErr.email = lang === 'en' ? 'Please enter a valid email address.' : 'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা দিন।';
    }
    if (message.trim().length < 10) {
      nextErr.message =
        lang === 'en'
          ? 'Please share a brief outline (at least 10 characters).'
          : 'অনুগ্রহ করে প্রজেক্টের সংক্ষিপ্ত বিবরণ লিখুন (অন্তত ১০ অক্ষর)।';
    }
    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) return;
    setSubmitted(true);
  };

  const activeServiceLabel = lang === 'en' ? serviceLabels[inquiryType].en : serviceLabels[inquiryType].bn;
  const mailtoSubject = encodeURIComponent(`[${serviceLabels[inquiryType].en}] Project Inquiry from ${name.trim()} — SLM TECHNOLOGY`);
  const mailtoBody = encodeURIComponent(
    `Name: ${name.trim()}\nEmail: ${email.trim()}${phone.trim() ? `\nPhone/WhatsApp: ${phone.trim()}` : ''}\nService: ${serviceLabels[inquiryType].en}\n\n${message.trim()}`
  );
  const whatsappText = encodeURIComponent(
    `Hello Md. Salim Hossain, I am ${name.trim() || 'interested'} (${serviceLabels[inquiryType].en}). ${message.trim()}`
  );

  return (
    <section id="developer" className="scroll-mt-24">
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-8 lg:p-10 transition-colors">
        {/* Always Visible Executive Developer Profile Header + Bio */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4 sm:gap-5">
              <img
                src="Images/Salim_Hossain.png"
                alt="Md. Salim Hossain"
                referrerPolicy="no-referrer"
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover object-top border border-slate-200 dark:border-slate-700 bg-white shrink-0"
              />
              <div>
                <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  {lang === 'en' ? 'Developer Information' : 'ডেভেলপার পরিচিতি'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
                  {lang === 'en' ? 'Md. Salim Hossain' : 'মোঃ সেলিম হোসেন'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'en'
                    ? 'Founder & Principal Software Developer · SLM TECHNOLOGY · Dhaka, Bangladesh'
                    : 'প্রতিষ্ঠাতা ও প্রধান সফটওয়্যার ডেভেলপার · SLM TECHNOLOGY · ঢাকা, বাংলাদেশ'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleExpanded}
              aria-expanded={expanded}
              aria-controls="developer-expanded-panel"
              className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                {expanded
                  ? lang === 'en' ? 'Hide Details' : 'সংক্ষিপ্ত করুন'
                  : lang === 'en' ? 'Contact & Full Profile' : 'বিস্তারিত ও যোগাযোগ দেখুন'}
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-4xl">
            {lang === 'en'
              ? 'I am Md. Salim Hossain, an Android application developer, web developer, and UI/UX designer based in Dhaka, Bangladesh. As the founder of SLM TECHNOLOGY, I build fast, reliable, and thoughtfully crafted digital solutions—ranging from offline-first mobile applications to modern, responsive websites and custom admin panels. In every project I undertake, I prioritize clean architecture, long-term dependability, and effortless usability so my clients and users receive real, lasting value.'
              : 'আমি মোঃ সেলিম হোসেন, ঢাকায় অবস্থানরত একজন অ্যান্ড্রয়েড অ্যাপ্লিকেশন, ওয়েব ডেভেলপার এবং UI/UX ডিজাইনার। SLM TECHNOLOGY-এর প্রতিষ্ঠাতা হিসেবে আমি ব্যক্তি ও প্রতিষ্ঠানের জন্য আধুনিক, দ্রুতগতির এবং নির্ভরযোগ্য সফটওয়্যার সলিউশন তৈরি করি—যার মধ্যে রয়েছে অফলাইন-ফার্স্ট মোবাইল অ্যাপ, রেসপন্সিভ ওয়েবসাইট এবং কাস্টম অ্যাডমিন প্যানেল। আমার প্রতিটি প্রজেক্টে আমি পরিচ্ছন্ন আর্কিটেকচার, দীর্ঘস্থায়ী পারফরম্যান্স ও সহজ ব্যবহারযোগ্যতাকে সর্বোচ্চ গুরুত্ব দিই, যাতে ক্লায়েন্ট ও ব্যবহারকারীরা বাস্তবসম্মত ও মানসম্মত ফলাফল পান।'}
          </p>

          {/* Compact Core Focus Line (Unboxed) */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{lang === 'en' ? 'Android Development' : 'অ্যান্ড্রয়েড অ্যাপ ডেভেলপমেন্ট'}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'en' ? 'Modern Web Engineering' : 'আধুনিক ওয়েব ইঞ্জিনিয়ারিং'}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'en' ? 'Bilingual UI/UX Systems' : 'দ্বিভাষিক UI/UX ডিজাইন'}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'en' ? 'Custom Admin Automation' : 'কাস্টম অ্যাডমিন অটোমেশন'}</span>
          </div>
        </div>

        {/* Collapsible Details & Project Inquiry Form */}
        {expanded && (
          <div
            id="developer-expanded-panel"
            className="mt-8 pt-8 border-t border-slate-200 dark:border-slate-800 animate-panel-in"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
              {/* Left: Credentials, Direct Contact & Digital Channels */}
              <div className="lg:col-span-5 space-y-6">
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {lang === 'en' ? 'Direct Communication' : 'সরাসরি যোগাযোগের তথ্য'}
                  </h3>
                  <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                    <div className="flex items-start gap-3">
                      <MapPin className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-1 shrink-0" />
                      <span>
                        {lang === 'en'
                          ? '28/1 Katherpool, Banianagar, Dhaka-1100, Bangladesh'
                          : '২৮/১ কাঠেরপুল, বানিয়ানগর, ঢাকা-১১০০, বাংলাদেশ'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <a
                        href="tel:+8801737462871"
                        className="font-mono tabular-nums hover:text-slate-950 dark:hover:text-white transition"
                      >
                        +8801737462871
                      </a>
                      <span className="text-slate-300 dark:text-slate-700">|</span>
                      <a
                        href="https://wa.me/8801737462871"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        WhatsApp
                      </a>
                    </div>
                    <div className="flex items-center gap-3">
                      <Mail className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <a
                        href="mailto:salimnaogaon@gmail.com"
                        className="hover:text-slate-950 dark:hover:text-white transition break-all"
                      >
                        salimnaogaon@gmail.com
                      </a>
                    </div>
                  </div>
                </div>

                <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {lang === 'en' ? 'Media & Social Channels' : 'মিডিয়া ও সোশ্যাল চ্যানেল'}
                  </h3>
                  <div className="flex flex-wrap gap-3 text-xs font-medium">
                    <a
                      href="https://www.facebook.com/salim.naogaon"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:border-indigo-400 text-slate-700 dark:text-slate-200 transition"
                    >
                      Facebook · salim.naogaon
                    </a>
                    <a
                      href="https://www.instagram.com/salim.naogaon"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:border-indigo-400 text-slate-700 dark:text-slate-200 transition"
                    >
                      Instagram · salim.naogaon
                    </a>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5 pt-1">
                    <a
                      href="https://www.youtube.com/@timetrails71"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700 p-3.5 transition"
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">Time Trails (@timetrails71)</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {lang === 'en'
                          ? 'Bangla historical documentaries & storytelling'
                          : 'বাংলা ঐতিহাসিক ডকুমেন্টারি ও তথ্যচিত্র'}
                      </p>
                    </a>
                    <a
                      href="https://www.youtube.com/@TechZone_71"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700 p-3.5 transition"
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">TechZone_71 (@TechZone_71)</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {lang === 'en'
                          ? 'Application walkthroughs & software guides'
                          : 'অ্যাপ ডেমো, রিভিউ ও প্রযুক্তি নির্দেশিকা'}
                      </p>
                    </a>
                  </div>
                </div>
              </div>

              {/* Right: Project Inquiry Form */}
              <div id="contact" className="lg:col-span-7 scroll-mt-24">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-6 sm:p-7">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {lang === 'en' ? 'Start a Project Discussion' : 'আপনার প্রজেক্ট নিয়ে আলোচনা করুন'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 mb-5">
                    {lang === 'en'
                      ? 'Need a custom Android app or responsive business website? Share your requirement to receive a clear timeline and plan.'
                      : 'আপনার ব্যবসা বা ব্যক্তিগত কাজের জন্য অ্যান্ড্রয়েড অ্যাপ অথবা আধুনিক ওয়েবসাইট প্রয়োজন? নিচে সংক্ষেপে লিখুন—দ্রুত পরিকল্পনা ও সময়সূচিসহ যোগাযোগ করা হবে।'}
                  </p>

                  {!submitted ? (
                    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                      {/* Service Selector */}
                      <div>
                        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                          {lang === 'en' ? 'What would you like to build?' : 'আপনি কী তৈরি করতে চান?'}
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {(['app', 'website', 'both', 'other'] as InquiryType[]).map((typeKey) => {
                            const active = inquiryType === typeKey;
                            return (
                              <button
                                key={typeKey}
                                type="button"
                                onClick={() => onChangeInquiryType(typeKey)}
                                className={`px-3 py-2 rounded-lg text-xs font-medium border transition whitespace-nowrap cursor-pointer ${
                                  active
                                    ? 'bg-indigo-600 border-indigo-600 text-white'
                                    : 'bg-white dark:bg-slate-950/70 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
                                }`}
                              >
                                {lang === 'en' ? serviceLabels[typeKey].en : serviceLabels[typeKey].bn}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="inq-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                            {lang === 'en' ? 'Full Name *' : 'পূর্ণ নাম *'}
                          </label>
                          <input
                            id="inq-name"
                            type="text"
                            value={name}
                            onChange={(e) => {
                              setName(e.target.value);
                              setErrors((prev) => ({ ...prev, name: undefined }));
                            }}
                            placeholder={lang === 'en' ? 'Your full name' : 'আপনার পূর্ণ নাম'}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          {errors.name && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.name}</p>}
                        </div>

                        <div>
                          <label htmlFor="inq-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                            {lang === 'en' ? 'Phone / WhatsApp (Optional)' : 'ফোন / WhatsApp (ঐচ্ছিক)'}
                          </label>
                          <input
                            id="inq-phone"
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+8801XXXXXXXXX"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="inq-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          {lang === 'en' ? 'Email Address *' : 'ইমেইল ঠিকানা *'}
                        </label>
                        <input
                          id="inq-email"
                          type="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            setErrors((prev) => ({ ...prev, email: undefined }));
                          }}
                          placeholder="you@example.com"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        {errors.email && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.email}</p>}
                      </div>

                      <div>
                        <label htmlFor="inq-msg" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          {lang === 'en' ? 'Project Summary *' : 'প্রজেক্টের বিবরণ *'}
                        </label>
                        <textarea
                          id="inq-msg"
                          rows={4}
                          value={message}
                          onChange={(e) => {
                            setMessage(e.target.value);
                            setErrors((prev) => ({ ...prev, message: undefined }));
                          }}
                          placeholder={
                            lang === 'en'
                              ? 'Briefly describe your app or website idea, key features, and target deadline...'
                              : 'আপনার অ্যাপ বা ওয়েবসাইটের ধারণা, প্রয়োজনীয় ফিচার এবং সম্ভাব্য সময়সীমা লিখুন...'
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        {errors.message && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.message}</p>}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="submit"
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition cursor-pointer"
                        >
                          <Send className="w-4 h-4" />
                          <span>{lang === 'en' ? 'Send Project Request' : 'অনুরোধ পাঠান'}</span>
                        </button>
                        <a
                          href={`https://wa.me/8801737462871?text=${whatsappText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition"
                        >
                          <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>{lang === 'en' ? 'Chat on WhatsApp' : 'WhatsApp-এ কথা বলুন'}</span>
                        </a>
                      </div>
                    </form>
                  ) : (
                    <div className="rounded-xl border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 p-5 space-y-4 animate-panel-in">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            {lang === 'en'
                              ? 'Your inquiry is ready to send!'
                              : 'আপনার প্রজেক্ট অনুরোধটি প্রস্তুত হয়েছে!'}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                            {lang === 'en'
                              ? `Service selected: ${activeServiceLabel}. Click below to dispatch instantly via Email or WhatsApp.`
                              : `নির্বাচিত সার্ভিস: ${activeServiceLabel}। দ্রুত পাঠাতে নিচে ইমেইল অথবা WhatsApp বাটনে ক্লিক করুন।`}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        <a
                          href={`mailto:salimnaogaon@gmail.com?subject=${mailtoSubject}&body=${mailtoBody}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>{lang === 'en' ? 'Open in Email App' : 'ইমেইল অ্যাপে পাঠান'}</span>
                        </a>
                        <a
                          href={`https://wa.me/8801737462871?text=${whatsappText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-semibold transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'en' ? 'Send via WhatsApp' : 'WhatsApp-এ পাঠান'}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setSubmitted(false);
                            setName('');
                            setEmail('');
                            setPhone('');
                            setMessage('');
                          }}
                          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          {lang === 'en' ? 'New Inquiry' : 'নতুন বার্তা'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
