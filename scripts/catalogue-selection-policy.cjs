// Text derivatives are suitable only when omitted diagrams/notation are not
// essential to understanding the book. These candidates need image-edition review.
const illustrated=/\b(calculus|geometry|geometrical|algebra|trigonometry|mathematics|mathematical|differential|integral|musical notation|music theory|counterpoint|atlas|anatomy|zoopraxography|photographic|knitting|crochet|embroidery|drawing lessons|handicraft|woodworking|woodwork|needlework|paper folding|paper cutting|handy book|handybook|engineering drawings|with diagrams|avec figures)\b/i;
const requiresIllustratedReview=book=>illustrated.test(book.title+' '+(book.subjects||[]).join(' '));
const reviewRecord=title=>/\b(?:book review|reviews of|review of|abstracts?|bibliography|catalogue of books|catalog of books|prospectus|annual report|proceedings of)\b/i.test(title);
module.exports={requiresIllustratedReview,reviewRecord};
