// mobile menu toggle
const hamburger=document.getElementById('hamburger');
const navLinks=document.getElementById('navLinks');
hamburger.addEventListener('click',()=>{navLinks.classList.toggle('active');});
// smooth scroll handled by CSS
// back to top button
const backBtn=document.getElementById('backToTop');
window.addEventListener('scroll',()=>{backBtn.classList.toggle('show',window.scrollY>200);});
backBtn.addEventListener('click',()=>{window.scrollTo({top:0,behavior:'smooth'});});
// form validation
const form=document.getElementById('contactForm');
form.addEventListener('submit',e=>{e.preventDefault();
  const [name,email,phone,message]=['name','email','phone','message'].map(id=>form.elements[id].value.trim());
  if(name&&email&&phone&&message){
    form.reset();
    document.getElementById('formSuccess').hidden=false;
    setTimeout(()=>{document.getElementById('formSuccess').hidden=true;},3000);
  }else{alert('Please fill all fields correctly.');}
});
