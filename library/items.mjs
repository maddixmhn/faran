export const name='FaranLMS'
const i=(url,en,fa,about,aboutFa)=>({url,title:[en,fa],about:[about,aboutFa]})
export const groups=[
  {title:['University','دانشگاه'],items:[
    i('/portal.html','University portal','درگاه دانشگاه','The first website of the university','نخستین سایت دانشگاه'),
    i('/university/administration.html','Administration','ساختار اداری','30 offices and their work','۳۰ واحد اداری و کارشان'),
    i('/university/faculties.html','Faculties','دانشکده‌ها','Faculties and programs','دانشکده‌ها و رشته‌ها'),
    i('/university/project.html','Project page','صفحهٔ پروژه','What the project is about','پروژه دربارهٔ چیست')]},
  {title:['Dashboards','داشبوردها'],items:[
    i('/dashboard.html','First dashboard','داشبورد نخست','The dashboard before the new one','داشبورد پیش از نسخهٔ جدید'),
    i('/campus/console.html','Command room','اتاق فرمان','The simulated university at work','دانشگاه شبیه‌سازی‌شده در حال کار')]},
  {title:['Papers and talks','مقاله و ارائه'],items:[
    i('/docs/article.html','Article','مقاله','The paper of the project','مقالهٔ پروژه'),
    i('/docs/presentation.html','Presentation','ارائه','Slides of the seminar course','اسلایدهای درس سمینار'),
    i('/docs/seminar.html','Seminar','سمینار','Short page for the seminar','صفحهٔ کوتاه سمینار'),
    i('/docs/semester-web.html','Semester workspace','میزکار نیمسال','Work of the semester, week by week','کارهای نیمسال، هفته به هفته'),
    i('/docs/faran-seminar.pdf','Seminar paper (PDF)','متن سمینار (PDF)','For printing','برای چاپ'),
    i('/docs/seminar-presentation.pdf','Slides (PDF)','اسلایدها (PDF)','For printing','برای چاپ')]},
  {title:['Maps and evidence','نقشه‌ها و مدارک'],items:[
    i('/topology/index.html','Service map','نقشهٔ سرویس‌ها','All services and their links','همهٔ سرویس‌ها و پیوندشان'),
    i('/topology/campus-sources.html','Sources','منابع','Guide and sources of the university','راهنما و منابع دانشگاه'),
    i('/topology/term-review.html','Term review','بررسی نیمسال','A dropped semester, step by step','پروندهٔ حذف نیمسال، گام به گام'),
    i('/docs/execution-evidence.png','Proof of a run','مدرک اجرا','Picture of a finished run','تصویر یک اجرای کامل'),
    i('/docs/n8n-execution-19.jpg','Workflow run','اجرای گردش کار','Picture from n8n','تصویر از n8n'),
    i('/docs/paperclip-console.png','Agents at work','ایجنت‌ها در کار','Picture from Paperclip','تصویر از Paperclip')]},
  {title:['Measuring','سنجش'],items:[
    i('/desk/lab.html','Data lab','آزمایشگاه داده','Load your data and measure it','دادهٔ خود را بسنجید'),
    i('/desk/capacity.html','Queue model','مدل صف','Waiting time and capacity','زمان انتظار و ظرفیت')]}
]
