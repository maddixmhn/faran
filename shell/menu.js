window.MENU = {
  name: 'FaranLMS', full: ['Autonomous University Digital Twin', 'همزاد دیجیتال دانشگاه خودگردان'], mark: '/tower.svg', git: 'https://github.com/maddixmhn/faranlms', peer: ['https://x-ray-eval.vercel.app', 'X-RAY'], fold: true,
  groups: [
    { name: ['Campus', 'پردیس'], items: [['/', 'Campus', 'پردیس'], ['/desk/', 'Overview', 'نمای کلی'], ['/campus/console.html', 'Command room', 'اتاق فرمان'], ['/desk/#units', 'Units', 'واحدها'], ['/university/administration.html', 'Administration', 'ساختار اداری']] },
    { name: ['Live lab', 'آزمایشگاه زنده'], items: [['/lab/#workflow', 'Workflow', 'گردش کار'], ['/lab/#agents', 'Agents at work', 'ایجنت‌ها سر کار'], ['/lab/#map', 'Home lab', 'هوم‌لب'], ['/lab/#services', 'Services', 'سرویس‌ها'], ['/lab/#machine', 'Linux machine', 'ماشین لینوکس']] },
    { name: ['Study', 'آموزش'], items: [['/desk/#courses', 'Courses', 'درس‌ها'], ['/desk/#groups', 'Groups', 'گروه‌ها'], ['/desk/#students', 'Students', 'دانشجویان'], ['/docs/semester-web.html', 'Semester', 'نیمسال'], ['/topology/term-review.html', 'Dropped semester', 'حذف نیمسال']] },
    { name: ['Work', 'کار'], items: [['/desk/#requests', 'Requests', 'درخواست‌ها'], ['/desk/#late', 'Late', 'دیرکرد'], ['/desk/#events', 'Events', 'رویدادها'], ['/desk/#agents', 'Agents', 'عامل‌ها'], ['/desk/#tools', 'Tools', 'ابزارها'], ['/report/', 'First run', 'نخستین اجرا']] },
    { name: ['Evaluation', 'ارزیابی'], items: [['/desk/#x-ray', 'X-RAY score', 'نمرهٔ X-RAY'], ['/desk/#connect', 'Connect X-RAY', 'اتصال X-RAY'], ['/desk/#runs', 'Runs', 'اجراها'], ['/desk/#reviews', 'Reviews', 'بازبینی'], ['/desk/#measurements', 'Measurements', 'اندازه‌گیری‌ها']] },
    { name: ['University', 'دانشگاه'], items: [['/university/about.html', 'About', 'درباره'], ['/university/faculties.html', 'Faculties', 'دانشکده‌ها'], ['/university/admissions.html', 'Admissions', 'پذیرش'], ['/university/education.html', 'Education', 'آموزش'], ['/university/student-services.html', 'Student services', 'خدمات دانشجویی'], ['/university/research.html', 'Research', 'پژوهش'], ['/university/finance.html', 'Finance', 'مالی'], ['/university/technology.html', 'Technology', 'فناوری'], ['/university/contact.html', 'Contact', 'تماس'], ['/university/project.html', 'The project', 'پروژه']] },
    { name: ['Evidence', 'شواهد'], items: [['/topology/campus-sources.html', 'Sources', 'منابع']] },
    { name: ['Paper and talk', 'مقاله و ارائه'], items: [['/docs/article.html', 'Article', 'مقاله'], ['/docs/presentation.html', 'Slides', 'اسلایدها'], ['/docs/seminar.html', 'Seminar', 'سمینار']] },
    { name: ['Start', 'راه‌اندازی'], items: [['/start/', 'Install and run', 'نصب و اجرا'], ['/start/apps.html', 'Apps', 'برنامه‌ها']] }
  ],
  under: { '/university/faculties.html': ['economics', 'engineering', 'languages', 'law', 'management', 'social'].map(x => '/university/' + x + '.html') }
}
