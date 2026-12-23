# E-Khata — ব্যক্তিগত APK তৈরির সহজ গাইড

এই `E-Khata-Project.zip` ফাইলের ভেতরে আপনার সম্পূর্ণ **E-Khata** অ্যাপের সোর্স কোড, বিল্ড করা ওয়েব ফাইল (`dist/`), Firebase সেটআপ, এবং Android APK বিল্ড করার অটো-ওয়ার্কফ্লো (`.github/workflows/build-apk.yml`) যুক্ত করা আছে।

## উপায় ১: কম্পিউটার ছাড়াই GitHub থেকে প্রাইভেট `.apk` তৈরি (সবচেয়ে সহজ)
1. [GitHub](https://github.com)-এ একটি **Private** নতুন রিপোজিটরি খুলুন (শুধু আপনিই দেখতে পাবেন)।
2. `E-Khata-Project.zip` আনজিপ করে সব ফাইল সেই রিপোজিটরিতে আপলোড (push) করুন।
3. রিপোজিটরির **Actions** ট্যাবে যান — স্বয়ংক্রিয়ভাবে **Build E-Khata APK** চলবে (প্রায় ৩–৫ মিনিট লাগবে)।
4. শেষ হলে **E-Khata-APK** নামের artifact-এ ক্লিক করে `app-debug.apk` ডাউনলোড করে ফোনে ইনস্টল করুন।

## উপায় ২: কম্পিউটারে Android Studio দিয়ে `.apk` তৈরি
1. `.zip` আনজিপ করে টার্মিনালে চালান:
   ```bash
   npm install --legacy-peer-deps
   npm run build
   npm install --save-dev @capacitor/core @capacitor/cli @capacitor/android
   npx cap add android
   npx cap sync android
   npx cap open android
   ```
2. Android Studio-তে **Build → Build Bundle(s) / APK(s) → Build APK(s)** ক্লিক করুন।

## দ্রষ্টব্য
- Firebase-এ Google/জিমেইল লগইন চালু রাখতে চাইলে Firebase Console → **Authentication → Settings → Authorized domains**-এ আপনার ব্যবহৃত ডোমেইন যুক্ত রাখুন।
- অ্যাপটি লগইন ছাড়াই সম্পূর্ণ অফলাইনেও চলে।
