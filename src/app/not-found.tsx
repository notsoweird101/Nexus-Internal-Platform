"use client"



interface NotFoundProps {
  isForum: boolean;
}

export default function NotFound({ isForum = false }: NotFoundProps) {


  return (
    <>

      
      <div className={`flex flex-col items-center justify-center h-screen w-screen text-center ${isForum ? "w-auto h-auto relative top-0":""}`}>
        
        <div className=" bg-zinc-900 p-16 rounded-xl">
          <h1 className="text-6xl font-bold text-red-600 mb-4 backdrop-filter backdrop-blur-2xl">404</h1>
        <p className="text-xl text-gray-700 mb-6">
          Oops! The page you're looking for cannot be found.
        </p>
        <p className="text-lg text-gray-500">
          Please check the URL or go back to the homepage.
        </p>
        </div>
        
      </div>
    </>
  );
}
