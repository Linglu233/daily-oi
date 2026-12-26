export function expandCatalog(value){
  if(!Array.isArray(value))return value;
  return value.map(q=>{
    if(!q._compact)return q;
    const {_compact,...record}=q;
    return {
      ...record,
      tags:q.tags||[],
      prerequisites:[],
      learningObjectives:[],
      hints:[],
      thinkingPatterns:[],
      commonMistakes:[],
      selfCheck:[],
      relatedProblems:q.relatedProblems||[],
      source:{url:q.url,verifiedAt:q.verifiedAt,metadata:q.sourceLabel||'洛谷公开题目目录'},
      verificationStatus:'verified',
      editorialStatus:'metadata-only',
      localJudge:true
    };
  });
}
